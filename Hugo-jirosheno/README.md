# Hugo content templates

Create future content with Hugo's archetypes:

```powershell
hugo new articles/my-article.md
hugo new projects/my-project.md
```

The section templates render the same article/documentation card structure as the static site, including cover images and vertical reading progress. The current stylesheet, script, and default cover assets are already included under `static/`.

Each new article automatically receives the article sidebar from `layouts/partials/article-sidebar.html`. Use `date`, `category`, `tags`, and `readTime` in its front matter.

To add narration, put an MP3 in `static/audio/` and set `audio = 'audio/my-article.mp3'` in the article's front matter. Leave it blank to omit the player. Preview with `hugo server -D` so the browser can analyse the same-origin MP3 for the waveform. The player still works with reduced motion enabled.

Each new project automatically receives the project sidebar from `layouts/partials/project-sidebar.html`. Use `status`, `role`, `timeline`, `tech`, `github`, `demo`, and `documentation` in its front matter. Both sidebars generate their table of contents from H2/H3 headings.
