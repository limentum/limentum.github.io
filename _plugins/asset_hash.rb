require "digest"

module Jekyll
  module AssetHashFilter
    # Returns an 8-character SHA-256 content hash for a site asset, falling back
    # to .scss/.sass sources for compiled CSS paths and build time if missing.
    def asset_hash(input)
      site = @context.registers[:site]
      cache = (site.data["_asset_hashes"] ||= {})
      rel = input.to_s.sub(%r{\A/+}, "")
      return cache[rel] if cache.key?(rel)

      source = site.source
      candidates = [File.join(source, rel)]
      if rel.end_with?(".css")
        candidates << File.join(source, rel.sub(/\.css\z/, ".scss"))
        candidates << File.join(source, rel.sub(/\.css\z/, ".sass"))
      end

      target = candidates.find { |path| File.file?(path) }
      cache[rel] = if target
        Digest::SHA256.file(target).hexdigest[0, 8]
      else
        site.time.to_i.to_s
      end
    end

    # Returns a 12-character SHA-256 hash of a string for deterministic cache versioning.
    def content_hash(input)
      Digest::SHA256.hexdigest(input.to_s)[0, 12]
    end
  end
end

Liquid::Template.register_filter(Jekyll::AssetHashFilter)
