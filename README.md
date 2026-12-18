# David Misyuk — Resume

Personal resume site for David Misyuk, a Clemson University computer science graduate targeting junior software engineering and applied AI roles in computer vision, pathfinding, and robotics.

- Live site: https://dmisyuk.github.io/online-cv/
- Print view: https://dmisyuk.github.io/online-cv/print/
- Source: https://github.com/dmisyuk/online-cv

The page includes projects, experience, education, skills, and a chat assistant that answers questions about David's background.

## Edit the resume

Update `_data/data.yml`. That file is the source of truth for the summary, projects, experience, education, skills, recommendations, and contact details.

Site title, description, and the GitHub Pages base path are in `_config.yml`.

## Preview locally

Requires Ruby and Bundler.

```bash
bundle install
bundle exec jekyll serve
```

Open http://localhost:4000/online-cv/

Docker is optional:

```bash
docker-compose up
```

The container serves the site at http://localhost:4000. With the `baseurl` in `_config.yml`, open http://localhost:4000/online-cv/.

## Print and PDF

Use the Print or PDF buttons on the site, or open `/print`.

## Credits

The visual template is Orbit by [Xiaoying Riley](http://themes.3rdwavemedia.com/) at 3rd Wave Media, used under the Creative Commons Attribution 3.0 License. Keep the footer attribution when you use the template.
