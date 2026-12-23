# Design

## Visual direction

Chalmers Sångkör is a living student choir with a shared black identity and three
distinct voices. Black `#000000`, white `#FFFFFF`, cool white `#F5F6F8`,
KK blue `#87B8FF`, MK green `#98D8A6`, DK yellow `#F6DF70` form the palette.
Accent colors identify a subchoir, never arbitrary categories.

Bricolage Grotesque carries the expressive headlines; DM Sans handles reading and
navigation. Both are variable, locally hosted fonts. Left-aligned copy and an
oversized headline sit beside a generous, unframed choir photograph. The homepage
then opens into a concert feature, three choir introductions, and an invitation
to join. Interior pages reuse the same vocabulary with quieter reading layouts.

```
black header: crest + name                  navigation
black hero: large headline       |         real choir photograph
            introduction         |         photo credit
            two actions          |         three choir colors
white:      next concert         |         dates / tickets
white:      three choirs with their own accent colors
black:      join / booking invitation
black:      contacts / social links / partners
```

The initial blue-led concept was revised after the choir clarified its identity.
The memorable element is the large type paired with documentary photography;
extra musical-note illustrations, decorative counters, and looping animations
would dilute it. The three colored choir panels communicate actual identity.
Use rounded buttons for actions and restrained image corners; do not give every
section a card outline. Respect reduced motion, keyboard navigation, and readable
contrast. Preserve existing public URLs and external booking/application paths.

React Bits BlurText and Motion animate the hero once. Reduced-motion users get
a static heading; CSS and noscript fallbacks keep all text readable.

The public site keeps its styles in `src/app/styles/`. The admin area uses shadcn components and Tailwind classes instead; see [Development](development.md#ui).

## Navigation and motion

| Navigation                                               | Treatment                                         |
| -------------------------------------------------------- | ------------------------------------------------- |
| Header, footer and home links, browser history           | Immediate content swap                            |
| Concert overview to a Concert, choir card to its history | Small forward slide; the shared photograph morphs |
| Choir detail breadcrumb back to the overview             | The same, in reverse                              |

- Each page owns a `PageTransition` around its content. The layout has none, so the header stays still and the footer stays out of the animation.
- A photograph morphs only on links tagged as deeper or return navigation, and its name must be unique to one choir or Concert.
- Transitions start at once and never block clicks. Reduced motion turns them off, and browsers without view transitions navigate normally.
- `NavigationPrefetch` prepares the public pages in the background, except on Save-Data and 2G connections. Admin links prefetch only from within the admin area.
- The page background behind the site is black, and header and footer pad for safe areas, so mobile browser chrome and overscroll continue the black identity.
