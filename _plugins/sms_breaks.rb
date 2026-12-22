# frozen_string_literal: true

# Inserts a <br /> after the leading <strong>Sender</strong> inside
# <blockquote class="sms"> message bubbles when Kramdown runs with
# hard_wrap: false, so Atom/RSS feeds and unstyled readers still break
# the sender name onto its own line without needing trailing spaces in Markdown.
Jekyll::Hooks.register [:documents, :pages], :post_convert do |item|
  next unless item.content.is_a?(String) && item.content.include?('class="sms"')

  item.content = item.content.gsub(%r{(<blockquote\b[^>]*\bclass="[^"]*\bsms\b[^"]*"[^>]*>)(.*?)(</blockquote>)}m) do
    open_tag = Regexp.last_match(1)
    inner = Regexp.last_match(2)
    close_tag = Regexp.last_match(3)

    updated = inner.gsub(%r{(<p\b[^>]*>\s*<strong>[^<]+</strong>)(?!\s*<br\b)(\r?\n)(?=\S)}) do
      "#{Regexp.last_match(1)}<br />#{Regexp.last_match(2)}"
    end

    "#{open_tag}#{updated}#{close_tag}"
  end
end
