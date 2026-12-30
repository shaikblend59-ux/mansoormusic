# Shaik Mansoor portfolio

A fast static site with no dependencies. Each project is one small file. The home page, catalogue, filters, related projects, project page and sitemap are all built from those files.

## Put it online

**GitHub Pages (updates itself when you edit a file)**
1. Create a repository on github.com and upload everything in this folder, including the `.github` folder. (On a Mac, press Cmd+Shift+. in Finder to see it.) The branch must be called `main`.
2. In the repository, open Settings, then Pages, and set Source to "GitHub Actions".
3. Open the Actions tab and run "Publish site". Your address appears there when it finishes.

**Any other host:** upload the contents of the `dist` folder. First set `url` in `src/content/site.json` to your real address and run `node build.mjs`, so search engines get the right links.

Do not open the pages by double-clicking them: YouTube refuses to play inside a file opened from disk. To look at the site on your computer, run `node build.mjs`, then `node serve.mjs`.

## Add a project

With Node installed: `node add.mjs https://youtu.be/XXXXXXXXXXX "Film Title"`, then fill in the file it makes.

Or on github.com: open `src/content/projects`, choose Add file, name it `film-title.json` (this becomes the page address) and paste:

```json
{
  "title": "Film Title",
  "titleTelugu": "optional",
  "date": "2027-01-15",
  "format": "Short film",
  "categories": ["short-films", "background-scores"],
  "studio": "Studio or channel",
  "roles": ["Composer", "Producer"],
  "summary": "One or two sentences about the film.",
  "scoreNote": "A few lines on the music.",
  "video": "YouTube ID, the 11 characters after youtu.be/",
  "runtime": 863,
  "featured": 1,
  "songs": [
    { "title": "Song", "artists": "Shaik Mansoor, Singer", "youtube": "YouTube ID", "runtime": 210, "cover": "cover-song.jpg" }
  ],
  "videos": [{ "label": "Teaser", "youtube": "YouTube ID", "runtime": 60 }],
  "links": [{ "label": "Listen on Spotify", "url": "https://..." }],
  "credits": [["Directed by", "Name"], ["Music", "Shaik Mansoor"]]
}
```

- Required: title, date, format, categories, summary. Delete any other line you do not need.
- `featured`: a number puts it in Selected works; 1 is the large opening piece.
- `image` and `still`: file names in `src/assets/img`. Without them the YouTube thumbnail is used. `still` is a clean frame for large sizes, ideally 1920 pixels wide.
- `spotify`: adds the release to the Listen on Spotify feature, for example `"spotify": { "title": "Nuvve Nuvve", "id": "album/3oSJsYLIUtIhGj6v48NiZe", "cover": "cover-nuvve.jpg" }`. The id is the part of the Spotify link after open.spotify.com/ and before any question mark. The newest film comes first. Add `"stores": "https://distrokid.com/hyperfollow/…"` inside it to list the release under Apple Music, iTunes and Amazon.
- A song can play your own file: use `"src": "song.mp3"` in place of `youtube` and put the file in `src/assets/audio`.
- `"draft": true` keeps a project off the site.

## Publish by hand

Run `node build.mjs --release`, then commit and push. This also updates the finished pages kept at the top of this folder, which GitHub serves in "Deploy from a branch" mode.

## Other changes

- Email, phone, social links and showreel: `src/content/site.json`
- Categories: `src/content/categories.json`. An empty category stays hidden until a project uses it.
- Enquiry form: it opens the visitor's email app. To have enquiries sent directly, create a form with a service such as Formspree and put its address in `formEndpoint`.
- Page text: `build.mjs`. Colours and type: the top of `src/assets/site.css`.
- `node build.mjs --draft` shows notes where information is missing. The normal build hides them.

## Add a Kuku TV series

Copy `src/content/projects/return-gift.json`. Put the wide image and the poster in `src/assets/img` and name them in `image` and `poster`. With the category `kuku-tv` and a poster, the series also appears in the Kuku TV section on the home page.
