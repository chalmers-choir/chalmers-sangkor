# Navigation and motion

The public site uses Cache Components for static shells and runtime publication
caches. Database content starts behind Suspense boundaries and is not embedded
during builds. The concert listing keeps its fixed introduction in the shell. `NavigationPrefetch` warms the bounded public inventory with the
documented router API. Newly published concert routes can still need a server
request on their first visit. Actual concert action
links use supported `prefetch={true}` to prepare their full route when visible.
Background inventory warming skips development, Save-Data and 2G connections.
Normal links work before prefetch completes and without native view transitions.

Publishing through an editor action or API invalidates published data and affected paths and the
owner's prepared client routes. This does not broadcast to other browsers.
Already-open anonymous pages can remain unchanged until navigation or reload;
the publication regression test explicitly verifies this behavior. Drafts are
never part of public cache entries or the public navigation inventory.

Administration links prefetch their loading shells only from within the admin
area. The owner checks remain in place for each protected read and mutation.
Admin pages share a small loading indicator while their content is fetched;
the links also indicate when a navigation is waiting for its shell.

## Navigation map

| Navigation                                               | Treatment                                                 |
| -------------------------------------------------------- | --------------------------------------------------------- |
| Header/footer main sections, home links, browser history | Immediate content swap; no page fade                      |
| Concert overview to its detail page                      | Small forward slide and matching concert photograph morph |
| Choir overview card to its history                       | Small forward slide and matching choir photograph morph   |
| Choir detail breadcrumb to overview                      | Reverse slide and matching photograph morph               |

Each page owns a `PageTransition` before its first DOM node. The layout has no
transition wrapper. The live root keeps the footer outside the changing page snapshot. The header
is isolated in its own unanimated snapshot so it stays visible when a scrolled
card-to-detail navigation resets the viewport to the top. Shared photo names are unique to each choir/concert and
activate only for explicitly tagged deeper/return links. Database-backed sections stream behind loading boundaries; static navigation
and the concert-list introduction stay in the initial shell.

The original React Bits homepage headline reveal is preserved. Directional transitions
start immediately, run concurrently, and pass pointer events through to the live
page. Reduced-motion preferences disable page movement and morphs. Unsupported
browsers keep normal client-side navigation.

## Mobile browser canvas

The HTML and body backgrounds are black. Main content stays white. The header
and footer include top/bottom safe-area padding; `viewport-fit=cover` and a black
browser theme color continue the black identity into supported mobile browser
chrome and overscroll regions. Actual address-bar behavior remains controlled
by the browser and operating system.

## Regression checks

Run `bun run test:server` for an isolated PostgreSQL-backed production build,
HTTP boundaries, public-page audits and desktop/mobile browser checks. Static
navigation tests block new document/route payloads after preparation; live
concert routes retain real server navigation and native transition checks.
History, reduced motion and the mobile canvas remain covered. The concert
workflow also warms the detail route, saves and previews privately, publishes,
checks all three public placements and verifies the published content.
