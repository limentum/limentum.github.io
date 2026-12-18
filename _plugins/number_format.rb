module Jekyll
  module NumberFormatFilter
    # Formats an integer with comma thousands separators (e.g. 26974 -> "26,974").
    def number_with_delimiter(input)
      return "" if input.nil?

      num = input.to_i
      sign = num < 0 ? "-" : ""
      digits = num.abs.to_s.reverse.gsub(/(\d{3})(?=\d)/, '\\1,').reverse
      "#{sign}#{digits}"
    end
  end
end

Liquid::Template.register_filter(Jekyll::NumberFormatFilter)
