source "https://rubygems.org"
# Hello! This is where you manage which Jekyll version is used to run.
# When you want to use a different version, change it below, save the
# file and run `bundle install`. Run Jekyll with `bundle exec`, like so:
#
#     bundle exec jekyll serve
#
# This will help ensure the proper Jekyll version is running.
# Happy Jekylling!
gem "jekyll", "~> 4.4"
# If you want to use GitHub Pages, remove the "gem "jekyll"" above and
# uncomment the line below. To upgrade, run `bundle update github-pages`.
# gem "github-pages", group: :jekyll_plugins
# If you have any plugins, put them here!
group :jekyll_plugins do
  gem "jekyll-seo-tag", "~> 2.8"
  gem "jekyll-sitemap", "~> 1.4"
  gem "jekyll-minifier", "~> 0.2"
end

# Used in CI to check the built site for broken links/images.
group :test do
  gem "html-proofer", "~> 5.0"
end

gem "bigdecimal" # Required by Liquid 4.0.x on Ruby 3.4+
gem "logger" # Required by Jekyll 4.4.x on Ruby 4.0+
gem "eventmachine", github: "eventmachine/eventmachine" # Required on Ruby 4.1+ (1.2.7 uses removed Data_Wrap_Struct)
