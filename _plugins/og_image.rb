require "cgi"
require "digest"
require "fileutils"
require "open3"
require "tmpdir"

module Jekyll
  # Generates typographic 1200x630 Open Graph title cards for Vestige chapters
  # and the Vestige table of contents page without using the profile picture logo.
  class OgImageGenerator < Jekyll::Generator
    safe true
    priority :normal

    WIDTH = 1200
    HEIGHT = 630
    DEFAULT_LOGO = "/assets/images/logo512.png"

    def generate(site)
      rasterizer = self.class.detect_rasterizer
      unless rasterizer
        message = "No SVG-to-PNG rasterizer found (checked rsvg-convert, resvg, magick); skipping OG image generation."
        if ENV["OG_IMAGE_REQUIRED"] == "1"
          raise "#{message} Set OG_IMAGE_REQUIRED=0 or install librsvg2-bin."
        end

        Jekyll.logger.warn "OgImage:", message
        return
      end

      collection = site.collections["vestige"]
      return unless collection

      docs = collection.docs
      return if docs.empty?

      cache_root = File.join(site.source, ".jekyll-cache", "og-images")
      output_dir = File.join(cache_root, "assets", "images", "og")
      FileUtils.mkdir_p(output_dir)

      site_logo = site.config["logo"] || DEFAULT_LOGO
      total_words = 0

      docs.each do |doc|
        words = self.class.word_count(doc.content)
        total_words += words
        next if self.class.custom_image?(doc.data["image"], site_logo)

        raw_slug = doc.data["slug"] || File.basename(doc.path, File.extname(doc.path))
        slug = "vestige-#{self.class.sanitize_slug(raw_slug)}"
        svg = self.class.build_chapter_svg(doc, words)
        chapter = doc.data["chapter"]
        alt_text = chapter ? "Vestige Chapter #{chapter}: #{doc.data["title"]}" : "Vestige: #{doc.data["title"]}"

        render_and_attach(site, cache_root, output_dir, rasterizer, slug, svg, doc, alt_text)
      end

      toc_page = site.pages.find { |p| p.url == "/vestige/" }
      if toc_page && !self.class.custom_image?(toc_page.data["image"], site_logo)
        svg = self.class.build_toc_svg(docs.size, total_words)
        render_and_attach(
          site,
          cache_root,
          output_dir,
          rasterizer,
          "vestige",
          svg,
          toc_page,
          "Vestige — Table of Contents by Limentum"
        )
      end
    end

    def self.detect_rasterizer
      %w[rsvg-convert resvg magick].find do |bin|
        system("command -v #{bin} >/dev/null 2>&1")
      end
    end

    def self.custom_image?(image, site_logo)
      return false if image.nil?

      path = image.is_a?(Hash) ? image["path"] : image.to_s
      return false if path.nil? || path.empty?

      path != DEFAULT_LOGO && path != site_logo
    end

    def self.sanitize_slug(str)
      str.to_s.downcase.gsub(/[^a-z0-9\-_]+/, "-").gsub(/\A-+|-+\z/, "")
    end

    def self.word_count(text)
      text.to_s.gsub(/<script\b[^>]*>.*?<\/script>/mi, " ")
          .gsub(/<[^>]+>/, " ")
          .split
          .size
    end

    def self.reading_minutes(words)
      minutes = (words + 100) / 200
      minutes < 1 ? 1 : minutes
    end

    def self.format_number(num)
      num.to_i.to_s.reverse.gsub(/(\d{3})(?=\d)/, '\\1,').reverse
    end

    def self.truncate_text(text, max_len)
      clean = text.to_s.gsub(/\s+/, " ").strip
      return clean if clean.length <= max_len

      cut = clean[0, max_len - 1]
      last_space = cut.rindex(" ")
      cut = cut[0, last_space] if last_space && last_space > max_len / 2
      "#{cut.rstrip}\u2026"
    end

    def self.wrap_title(title, max_chars:, max_lines: 3)
      words = title.to_s.gsub(/\s+/, " ").strip.split(" ")
      return [""] if words.empty?

      lines = []
      current = ""
      words.each_with_index do |word, idx|
        candidate = current.empty? ? word : "#{current} #{word}"
        if candidate.length <= max_chars || current.empty?
          current = candidate
        else
          if lines.length == max_lines - 1
            rest = ([current] + words[idx..]).join(" ")
            lines << truncate_text(rest, max_chars)
            current = ""
            break
          end
          lines << current
          current = word
        end
      end
      lines << truncate_text(current, max_chars) unless current.empty?
      lines
    end

    def self.title_layout(title)
      len = title.to_s.strip.length
      if len <= 22
        { font_size: 74, line_height: 86, max_chars: 22 }
      elsif len <= 44
        { font_size: 62, line_height: 74, max_chars: 26 }
      else
        { font_size: 52, line_height: 64, max_chars: 32 }
      end
    end

    def self.build_chapter_svg(doc, words)
      chapter = doc.data["chapter"]
      kicker = chapter ? "VESTIGE \u00b7 CHAPTER #{chapter}" : "VESTIGE"
      title = doc.data["title"].to_s
      date_obj = doc.data["date"]
      meta_parts = []
      meta_parts << date_obj.strftime("%B %-d, %Y") if date_obj.respond_to?(:strftime)
      meta_parts << "#{reading_minutes(words)} min read"
      meta = meta_parts.join(" \u00b7 ")
      summary = doc.data["summary"] ? truncate_text(doc.data["summary"], 110) : nil

      build_card_svg(kicker: kicker, title: title, meta: meta, summary: summary)
    end

    def self.build_toc_svg(chapter_count, total_words)
      label = chapter_count == 1 ? "chapter" : "chapters"
      meta = "#{chapter_count} #{label} \u00b7 #{format_number(total_words)} words"
      build_card_svg(
        kicker: "STORY \u00b7 TABLE OF CONTENTS",
        title: "Vestige",
        meta: meta,
        summary: "a vestige of the puzzle, a fragment of the whole."
      )
    end

    def self.build_card_svg(kicker:, title:, meta:, summary: nil)
      layout = title_layout(title)
      lines = wrap_title(title, max_chars: layout[:max_chars], max_lines: 3)
      font_size = layout[:font_size]
      line_height = layout[:line_height]

      title_start_y = case lines.length
                      when 1 then 278
                      when 2 then 246
                      else 216
                      end

      title_tspans = lines.each_with_index.map do |line, idx|
        y = title_start_y + (idx * line_height)
        %(<text x="96" y="#{y}" font-family="Roboto, 'DejaVu Sans', Arial, sans-serif" font-size="#{font_size}" font-weight="700" fill="#f0f0f5" letter-spacing="-1">#{CGI.escapeHTML(line)}</text>)
      end.join("\n  ")

      after_title_y = title_start_y + ((lines.length - 1) * line_height)
      summary_svg = ""
      if summary && !summary.empty?
        summary_y = [after_title_y + 56, 440].min
        summary_svg = %(<text x="96" y="#{summary_y}" font-family="Roboto, 'DejaVu Sans', Arial, sans-serif" font-size="24" font-weight="400" fill="#a1a1b0">#{CGI.escapeHTML(summary)}</text>)
        meta_y = summary_y + 42
      else
        meta_y = [after_title_y + 58, 468].min
      end

      <<~SVG
        <?xml version="1.0" encoding="UTF-8"?>
        <svg xmlns="http://www.w3.org/2000/svg" width="#{WIDTH}" height="#{HEIGHT}" viewBox="0 0 #{WIDTH} #{HEIGHT}" role="img" aria-label="#{CGI.escapeHTML(title)}">
          <defs>
            <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#0b0b0f"/>
              <stop offset="100%" stop-color="#14141b"/>
            </linearGradient>
            <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#e46e55"/>
              <stop offset="55%" stop-color="#cfbae1"/>
              <stop offset="100%" stop-color="#84cab7"/>
            </linearGradient>
          </defs>
          <rect width="#{WIDTH}" height="#{HEIGHT}" fill="url(#bg)"/>
          <rect x="0" y="0" width="#{WIDTH}" height="8" fill="url(#accent)"/>
          <rect x="44" y="44" width="#{WIDTH - 88}" height="#{HEIGHT - 88}" rx="18" fill="none" stroke="#cfbae1" stroke-opacity="0.22" stroke-width="2"/>
          <circle cx="1090" cy="118" r="140" fill="#e46e55" fill-opacity="0.06"/>
          <circle cx="1020" cy="510" r="170" fill="#84cab7" fill-opacity="0.05"/>
          <text x="96" y="138" font-family="Roboto, 'DejaVu Sans', Arial, sans-serif" font-size="22" font-weight="700" fill="#e46e55" letter-spacing="3.5">#{CGI.escapeHTML(kicker)}</text>
          <line x1="96" y1="162" x2="184" y2="162" stroke="#84cab7" stroke-width="3" stroke-linecap="round"/>
          #{title_tspans}
          #{summary_svg}
          <text x="96" y="#{meta_y}" font-family="Roboto, 'DejaVu Sans', Arial, sans-serif" font-size="24" font-weight="500" fill="#cfbae1">#{CGI.escapeHTML(meta)}</text>
          <line x1="96" y1="518" x2="1104" y2="518" stroke="#cfbae1" stroke-opacity="0.2" stroke-width="1.5"/>
          <text x="96" y="556" font-family="Roboto, 'DejaVu Sans', Arial, sans-serif" font-size="22" font-weight="500" fill="#a1a1b0">by Limentum</text>
          <text x="1104" y="556" text-anchor="end" font-family="Roboto, 'DejaVu Sans', Arial, sans-serif" font-size="22" font-weight="500" fill="#84cab7">projects.limentum.com</text>
        </svg>
      SVG
    end

    private

    def render_and_attach(site, cache_root, output_dir, rasterizer, slug, svg, item, alt_text)
      png_filename = "#{slug}.png"
      png_path = File.join(output_dir, png_filename)
      hash_path = File.join(output_dir, "#{slug}.sha256")
      digest = Digest::SHA256.hexdigest(svg)

      unless File.file?(png_path) && File.file?(hash_path) && File.read(hash_path).strip == digest
        Dir.mktmpdir("og-image-") do |tmp|
          svg_path = File.join(tmp, "#{slug}.svg")
          File.write(svg_path, svg)
          cmd = case rasterizer
                when "rsvg-convert"
                  ["rsvg-convert", "-w", WIDTH.to_s, "-h", HEIGHT.to_s, "-o", png_path, svg_path]
                when "resvg"
                  ["resvg", svg_path, png_path]
                when "magick"
                  ["magick", svg_path, "-resize", "#{WIDTH}x#{HEIGHT}", png_path]
                end
          output, status = Open3.capture2e(*cmd)
          unless status.success?
            raise "Failed to render OG image #{png_filename} with #{rasterizer}: #{output}"
          end
        end
        File.write(hash_path, digest)
      end

      rel_dir = "assets/images/og"
      already_registered = site.static_files.any? { |sf| sf.relative_path == "/#{rel_dir}/#{png_filename}" }
      unless already_registered
        site.static_files << Jekyll::StaticFile.new(site, cache_root, rel_dir, png_filename)
      end

      item.data["image"] = {
        "path" => "/#{rel_dir}/#{png_filename}",
        "width" => WIDTH,
        "height" => HEIGHT,
        "alt" => alt_text
      }
    end
  end
end
