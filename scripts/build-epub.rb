#!/usr/bin/env ruby
# frozen_string_literal: true

require "cgi"
require "date"
require "fileutils"
require "kramdown"
require "kramdown-parser-gfm"
require "open3"
require "time"
require "tmpdir"
require "yaml"

ROOT = File.expand_path("..", __dir__)
CONFIG_PATH = File.join(ROOT, "_config.yml")
CHAPTERS_DIR = File.join(ROOT, "_vestige")

EPUB_CSS = <<~CSS
  body {
    font-family: Georgia, "Palatino Linotype", serif;
    line-height: 1.65;
    margin: 0;
  }

  h1 {
    font-size: 1.5em;
    line-height: 1.25;
    margin: 1.2em 0 0.8em;
    page-break-before: always;
  }

  p {
    text-indent: 1.4em;
    margin: 0 0 0.7em;
    orphans: 2;
    widows: 2;
  }

  .chapter-date {
    text-indent: 0;
    text-align: center;
    font-style: italic;
    font-size: 0.92em;
    margin: 1em 0 1.4em;
  }

  figure {
    margin: 1.2em 0;
    padding: 0.6em 1em;
    border-left: 3px solid #999;
  }

  figure p {
    text-indent: 0;
    margin: 0 0 0.35em;
  }

  figure p:nth-child(even) {
    text-indent: 1.2em;
  }

  figure p:last-of-type {
    margin-bottom: 0;
  }

  figcaption {
    margin-top: 0.5em;
    font-size: 0.88em;
    text-align: right;
  }

  .center {
    text-align: center;
    border: 1px solid #999;
    padding: 0.6em 1em;
    margin: 1.2em auto;
  }

  .center p {
    text-indent: 0;
    margin: 0;
  }

  .altFont {
    font-style: italic;
    letter-spacing: 0.02em;
  }

  blockquote.sms {
    margin: 1.2em 0;
    padding: 0.7em 0.85em;
    border: 1px solid #bbb;
    border-radius: 8px;
    font-family: -apple-system, Helvetica, Arial, sans-serif;
  }

  blockquote.sms p {
    text-indent: 0;
    margin: 0 15% 0.55em 0;
    padding: 0.45em 0.7em;
    border: 1px solid #ccc;
    border-radius: 10px;
    line-height: 1.45;
    font-size: 0.92em;
  }

  blockquote.sms p:last-child {
    margin-bottom: 0;
  }

  blockquote.sms p.sms-out {
    margin-left: 15%;
    margin-right: 0;
    border-color: #888;
  }

  blockquote.sms p.sms-header {
    margin: 0 0 0.65em;
    padding: 0 0 0.4em;
    border: 0;
    border-bottom: 1px solid #ccc;
    border-radius: 0;
    text-align: center;
    font-weight: bold;
    font-size: 0.85em;
  }

  blockquote.sms p.sms-meta {
    margin: 0.35em 0;
    padding: 0;
    border: 0;
    border-radius: 0;
    text-align: center;
    font-size: 0.8em;
    font-style: italic;
  }

  blockquote.call {
    margin: 1.2em 0;
    padding: 0.75em 0.95em;
    border: 1px solid #bbb;
    border-top: 3px solid #555;
    border-radius: 8px;
  }

  blockquote.call.voicemail {
    border-top-color: #cc5239;
  }

  blockquote.call p {
    text-indent: 0;
    margin: 0 0 0.6em;
    padding-left: 0.75em;
    border-left: 2px solid #ccc;
    line-height: 1.5;
    font-size: 0.94em;
  }

  blockquote.call p:last-child {
    margin-bottom: 0;
  }

  blockquote.call p.call-out {
    border-left: 3px solid #666;
  }

  blockquote.call p.call-header {
    margin: 0 0 0.7em;
    padding: 0 0 0.45em;
    border-left: 0;
    border-bottom: 1px solid #ccc;
    font-family: -apple-system, Helvetica, Arial, sans-serif;
    font-weight: bold;
    font-size: 0.85em;
  }

  blockquote.call p.call-meta {
    margin: 0.4em 0;
    padding: 0;
    border-left: 0;
    text-align: center;
    font-family: -apple-system, Helvetica, Arial, sans-serif;
    font-size: 0.8em;
    font-style: italic;
  }

  .content-notes {
    margin: 0 0 1.2em;
    padding: 0.6em 0.9em;
    border-left: 3px solid #cc5239;
    font-size: 0.9em;
  }

  .content-notes p {
    text-indent: 0;
    margin: 0 0 0.3em;
  }

  .content-notes ul {
    margin: 0.3em 0 0;
    padding-left: 1.2em;
  }

  hr {
    border: 0;
    border-top: 1px solid #bbb;
    margin: 1.4em 0;
  }
CSS

def parse_chapter_file(path)
  raw = File.read(path, encoding: "UTF-8")
  unless raw =~ /\A---\s*\r?\n(.*?)\r?\n---\s*\r?\n?(.*)\z/m
    raise "Missing YAML front matter in #{path}"
  end

  meta = YAML.safe_load($1, permitted_classes: [Date, Time]) || {}
  body = $2
  { path: path, meta: meta, body: body }
end

def render_content_notes(notes)
  return "" if notes.nil? || (notes.respond_to?(:empty?) && notes.empty?)

  if notes.is_a?(Array)
    items = notes.map { |note| "<li>#{CGI.escapeHTML(note.to_s)}</li>" }.join("\n")
    %(<aside class="content-notes"><p><strong>Content notes:</strong></p><ul>\n#{items}\n</ul></aside>)
  else
    %(<aside class="content-notes"><p><strong>Content notes:</strong> #{CGI.escapeHTML(notes.to_s)}</p></aside>)
  end
end

def render_chapter_date(date_val)
  return "" if date_val.nil?

  formatted = if date_val.respond_to?(:strftime)
                date_val.strftime("%B %-d, %Y")
              else
                Date.parse(date_val.to_s).strftime("%B %-d, %Y")
              end
  iso = if date_val.respond_to?(:strftime)
          date_val.strftime("%Y-%m-%d")
        else
          Date.parse(date_val.to_s).strftime("%Y-%m-%d")
        end

  %(<p class="chapter-date"><time datetime="#{CGI.escapeHTML(iso)}">#{CGI.escapeHTML(formatted)}</time></p>)
rescue ArgumentError
  ""
end

def render_chapter_html(chapter)
  meta = chapter[:meta]
  title = meta["title"].to_s
  num = meta["chapter"]
  heading = num ? "Chapter #{num}: #{title}" : title

  html = Kramdown::Document.new(
    chapter[:body],
    input: "GFM",
    auto_ids: true,
    entity_output: :as_char,
    smart_quotes: %w[lsquo rsquo ldquo rdquo]
  ).to_html

  # Strip hidden decorative quips that belong only to the web DOM
  html.gsub!(/<small\b[^>]*\bid=["']?useless["']?[^>]*>.*?<\/small>\s*/mi, "")

  # Mirror _plugins/sms_breaks.rb for speaker labels inside .sms and .call blocks
  if html.match?(/\bclass="[^"]*\b(?:sms|call)\b[^"]*"/)
    html = html.gsub(%r{(<blockquote\b[^>]*\bclass="[^"]*\b(?:sms|call)\b[^"]*"[^>]*>)(.*?)(</blockquote>)}m) do
      open_tag = Regexp.last_match(1)
      inner = Regexp.last_match(2)
      close_tag = Regexp.last_match(3)

      updated = inner.gsub(%r{(<p\b[^>]*>\s*<strong>[^<]+</strong>)(?!\s*<br\b)(\r?\n)(?=\S)}) do
        "#{Regexp.last_match(1)}<br />#{Regexp.last_match(2)}"
      end

      "#{open_tag}#{updated}#{close_tag}"
    end
  end

  date_html = render_chapter_date(meta["story_date"])
  unless date_html.empty?
    if html.include?("<hr />")
      html = html.sub("<hr />", "<hr />\n#{date_html}")
    else
      html = "#{date_html}\n#{html}"
    end
  end

  notes_html = render_content_notes(meta["content_notes"])
  section_id = File.basename(chapter[:path], File.extname(chapter[:path])).gsub(/[^a-zA-Z0-9\-_]+/, "-")

  <<~HTML
    <section id="chapter-#{CGI.escapeHTML(section_id)}">
    <h1>#{CGI.escapeHTML(heading)}</h1>
    #{notes_html}
    #{html}
    </section>
  HTML
end

def build_document_html(chapters, lang)
  sections = chapters.map { |ch| render_chapter_html(ch) }.join("\n")
  <<~HTML
    <!DOCTYPE html>
    <html lang="#{CGI.escapeHTML(lang)}">
    <head>
      <meta charset="UTF-8">
      <title>Vestige</title>
    </head>
    <body>
    #{sections}
    </body>
    </html>
  HTML
end

dump_html_path = nil
output_path = nil

i = 0
while i < ARGV.length
  arg = ARGV[i]
  if arg == "--dump-html"
    i += 1
    dump_html_path = ARGV[i] || raise("--dump-html requires a file path")
  else
    output_path = arg
  end
  i += 1
end

output_path ||= File.join(ROOT, "_site", "vestige.epub")

config = File.file?(CONFIG_PATH) ? (YAML.safe_load_file(CONFIG_PATH) || {}) : {}
lang = (config["lang"] || "en_CA").tr("_", "-")
author_name = config.dig("author", "name")
author = author_name ? "#{author_name} (Limentum)" : "Limentum"

chapter_files = Dir.glob(File.join(CHAPTERS_DIR, "*.md"))
raise "No chapter files found in #{CHAPTERS_DIR}" if chapter_files.empty?

chapters = chapter_files.map { |path| parse_chapter_file(path) }
chapters.sort_by! { |ch| [ch[:meta]["chapter"].to_f, ch[:meta]["title"].to_s] }

assembled_html = build_document_html(chapters, lang)

if dump_html_path
  FileUtils.mkdir_p(File.dirname(File.expand_path(dump_html_path)))
  File.write(dump_html_path, assembled_html, encoding: "UTF-8")
  puts "Wrote assembled EPUB HTML to #{dump_html_path} (#{chapters.size} chapters)"
  exit 0
end

unless system("command -v pandoc >/dev/null 2>&1")
  warn "Error: pandoc is not installed or not in PATH. Install pandoc to build #{output_path}."
  exit 1
end

FileUtils.mkdir_p(File.dirname(File.expand_path(output_path)))

Dir.mktmpdir("vestige-epub-") do |tmp|
  html_path = File.join(tmp, "vestige.html")
  css_path = File.join(tmp, "epub.css")
  File.write(html_path, assembled_html, encoding: "UTF-8")
  File.write(css_path, EPUB_CSS, encoding: "UTF-8")

  cmd = [
    "pandoc",
    html_path,
    "-f", "html",
    "-t", "epub3",
    "--toc",
    "--toc-depth=1",
    "--css=#{css_path}",
    "--metadata", "title=Vestige",
    "--metadata", "author=#{author}",
    "--metadata", "lang=#{lang}",
    "-o", output_path
  ]

  output, status = Open3.capture2e(*cmd)
  unless status.success?
    warn "pandoc failed:\n#{output}"
    exit status.exitstatus || 1
  end
end

puts "Built EPUB: #{output_path} (#{chapters.size} chapters)"
