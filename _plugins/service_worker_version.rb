require "digest"

# Stamps service_worker.js with a hash of the built site so any change to any
# output file (pages, feed, assets) invalidates the offline cache.
Jekyll::Hooks.register :site, :post_write do |site|
  sw_path = File.join(site.dest, "service_worker.js")
  next unless File.file?(sw_path)

  digest = Digest::SHA256.new
  Dir.glob(File.join(site.dest, "**", "*")).sort.each do |path|
    next if path == sw_path || !File.file?(path)
    digest << path.delete_prefix(site.dest) << "\0" << File.binread(path)
  end

  content = File.read(sw_path)
  File.write(sw_path, content.sub("__SW_BUILD_HASH__", digest.hexdigest[0, 12]))
end
