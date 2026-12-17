# Security

autodemo runs a local browser against pages you point it at and writes video
files to your disk. It uploads nothing.

Things to keep in mind:

- A storyboard's `js` steps run JavaScript in the page, and `routes` replace
  network responses. Only run storyboards you or your agent wrote.
- Storage-state files (`storage_state`) hold session cookies. Keep them out of
  git.
- Check the contact sheet before sharing a video: it may show private data.

To report a vulnerability, use GitHub's private vulnerability reporting on this
repository (Security → Report a vulnerability). Please don't open a public issue.
