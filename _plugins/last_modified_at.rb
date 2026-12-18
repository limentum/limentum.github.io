require "open3"
require "pathname"
require "time"

# Populates `last_modified_at` from git commit history for documents and pages
# unless an explicit `last_modified_at` front-matter value is already set.
Jekyll::Hooks.register :site, :post_read do |site|
  source_root = Pathname.new(File.expand_path(site.source))
  cache = {}

  lookup_mtime = lambda do |full_path|
    abs_path = Pathname.new(File.expand_path(full_path))
    next nil unless abs_path.file?

    rel_path = begin
      abs_path.relative_path_from(source_root).to_s
    rescue ArgumentError
      next File.mtime(abs_path.to_s)
    end

    next cache[rel_path] if cache.key?(rel_path)

    timestamp = nil
    begin
      output, status = Open3.capture2(
        "git", "-C", site.source, "log", "-1", "--format=%cI", "--", rel_path
      )
      stripped = output.strip
      timestamp = Time.iso8601(stripped) if status.success? && !stripped.empty?
    rescue StandardError
      timestamp = nil
    end

    cache[rel_path] = timestamp || File.mtime(abs_path.to_s)
  end

  items = site.documents + site.pages
  items.each do |item|
    next if item.data.key?("last_modified_at") && !item.data["last_modified_at"].nil?
    next unless item.path.is_a?(String) && !item.path.empty?

    full_path = File.exist?(item.path) ? item.path : File.join(site.source, item.path)
    next unless File.file?(full_path)

    mtime = lookup_mtime.call(full_path)
    item.data["last_modified_at"] = mtime if mtime
  end
end
