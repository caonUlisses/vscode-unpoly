export interface ValueHint {
  label: string;
  description?: string;
}

export interface ValueSpec {
  kind: 'enum' | 'layer' | 'transition' | 'animation';
  values: ValueHint[];
  /** Whether the value is a CSS selector where Unpoly selectors and document symbols apply. */
  selector?: boolean;
  /** Whether IDs and classes from the current document should be offered. */
  selectorSymbols?: boolean;
}

const METHOD_VALUES: ValueHint[] = [
  { label: 'get', description: 'Fetch content with a GET request.' },
  { label: 'post', description: 'Submit content with a POST request.' },
  { label: 'put', description: 'Send a PUT request (converted to POST with a _method parameter).' },
  { label: 'patch', description: 'Send a PATCH request (converted to POST with a _method parameter).' },
  { label: 'delete', description: 'Send a DELETE request (converted to POST with a _method parameter).' },
];

const FOCUS_VALUES: ValueHint[] = [
  { label: 'auto', description: 'Apply the default focus strategy for navigation or minor updates.' },
  { label: 'target', description: 'Focus the updated fragment.' },
  { label: 'hash', description: 'Focus the element matching the #hash in the updated URL.' },
  { label: 'main', description: 'Focus the updated layer\'s main fragment.' },
  { label: 'layer', description: 'Focus the container element of the updated layer.' },
  { label: 'keep', description: 'Preserve focus-related state through the fragment update.' },
  { label: 'restore', description: 'Restore the focus remembered for the updated URL.' },
  { label: 'false', description: 'Do not change focus after the update.' },
];

const SCROLL_VALUES: ValueHint[] = [
  { label: 'auto', description: 'Apply the default scrolling strategy for navigation or minor updates.' },
  { label: 'target', description: 'Scroll the updated fragment into view.' },
  { label: 'hash', description: 'Reveal the element matching the #hash in the updated URL.' },
  { label: 'layer', description: 'Reveal the container element of the updated layer.' },
  { label: 'main', description: 'Reveal the updated layer\'s main fragment.' },
  { label: 'top', description: 'Scroll the viewport to the top.' },
  { label: 'bottom', description: 'Scroll the viewport to the bottom.' },
  { label: 'keep', description: 'Preserve the current scroll positions.' },
  { label: 'restore', description: 'Restore the scroll positions remembered for the updated URL.' },
  { label: 'false', description: 'Do not change any scroll positions.' },
];

export const LAYER_MODES: ValueHint[] = [
  { label: 'modal', description: 'A box centered over a dimmed backdrop.' },
  { label: 'drawer', description: 'A drawer sliding in from the side.' },
  { label: 'popup', description: 'A popup menu anchored to a link.' },
  { label: 'cover', description: 'An overlay covering the entire screen.' },
];

export const TRANSITION_VALUES: ValueHint[] = [
  { label: 'cross-fade', description: 'Fades out the old element while simultaneously fading in the new element.' },
  { label: 'move-up', description: 'Moves the old element up and out at the top while the new element moves up from below.' },
  { label: 'move-down', description: 'Moves the old element down and out at the bottom while the new element moves down from above.' },
  { label: 'move-left', description: 'Moves the old element left and out at the left edge while the new element moves left from the right.' },
  { label: 'move-right', description: 'Moves the old element right and out at the right edge while the new element moves right from the left.' },
  { label: 'none', description: 'Swaps the elements instantly, with no visible effect.' },
  { label: 'false', description: 'Swaps the elements instantly, with no visible effect.' },
];

export const ANIMATION_VALUES: ValueHint[] = [
  { label: 'fade-in', description: 'Fades the element in from 0% to 100% opacity.' },
  { label: 'fade-out', description: 'Fades the element out from its current opacity to 0%.' },
  { label: 'move-to-top', description: 'Moves the element upward until it exits at the top edge.' },
  { label: 'move-from-top', description: 'Moves the element downward from beyond the top edge into position.' },
  { label: 'move-to-bottom', description: 'Moves the element downward until it exits at the bottom edge.' },
  { label: 'move-from-bottom', description: 'Moves the element upward from beyond the bottom edge into position.' },
  { label: 'move-to-left', description: 'Moves the element leftward until it exits at the left edge.' },
  { label: 'move-from-left', description: 'Moves the element rightward from beyond the left edge into position.' },
  { label: 'move-to-right', description: 'Moves the element rightward until it exits at the right edge.' },
  { label: 'move-from-right', description: 'Moves the element leftward from beyond the right edge into position.' },
  { label: 'none', description: 'Shows or removes the element instantly, with no visible effect.' },
  { label: 'false', description: 'Shows or removes the element instantly, with no visible effect.' },
];

const SIZE_VALUES: ValueHint[] = [
  { label: 'small', description: 'A small overlay.' },
  { label: 'medium', description: 'The default overlay size.' },
  { label: 'large', description: 'A large overlay.' },
  { label: 'full', description: 'A full-width overlay.' },
  { label: 'grow', description: 'Grow the overlay with its content.' },
];

const SELECTOR_ONLY: ValueSpec = {
  kind: 'enum',
  values: [],
  selector: true,
  selectorSymbols: true,
};

export const VALUE_SPECS: Record<string, ValueSpec> = {
  'up-method': { kind: 'enum', values: METHOD_VALUES },
  'up-validate-method': { kind: 'enum', values: METHOD_VALUES },
  'up-layer': { kind: 'layer', values: [] },
  'up-mode': { kind: 'enum', values: LAYER_MODES },
  'up-position': {
    kind: 'enum',
    values: [
      { label: 'top', description: 'Place the popup above its origin.' },
      { label: 'right', description: 'Place the popup right of its origin, or open a drawer on the right edge.' },
      { label: 'bottom', description: 'Place the popup below its origin.' },
      { label: 'left', description: 'Place the popup left of its origin, or open a drawer on the left edge.' },
    ],
  },
  'up-align': {
    kind: 'enum',
    values: [
      { label: 'left', description: 'Align the popup edges on the left.' },
      { label: 'right', description: 'Align the popup edges on the right.' },
      { label: 'center', description: 'Center the popup on the matching axis.' },
      { label: 'top', description: 'Align the popup edges on the top.' },
      { label: 'bottom', description: 'Align the popup edges on the bottom.' },
    ],
  },
  'up-size': { kind: 'enum', values: SIZE_VALUES },
  'up-transition': { kind: 'transition', values: TRANSITION_VALUES },
  'up-fail-transition': { kind: 'transition', values: TRANSITION_VALUES },
  'up-animation': { kind: 'animation', values: ANIMATION_VALUES },
  'up-close-animation': { kind: 'animation', values: ANIMATION_VALUES },
  'up-history': {
    kind: 'enum',
    values: [
      { label: 'auto', description: 'Update history when the target is a main target (default).' },
      { label: 'true', description: 'Always update the browser history.' },
      { label: 'false', description: 'Never update the browser history.' },
    ],
  },
  'up-focus': { kind: 'enum', values: FOCUS_VALUES, selector: true, selectorSymbols: true },
  'up-fail-focus': { kind: 'enum', values: FOCUS_VALUES, selector: true, selectorSymbols: true },
  'up-scroll': { kind: 'enum', values: SCROLL_VALUES, selector: true, selectorSymbols: true },
  'up-fail-scroll': { kind: 'enum', values: SCROLL_VALUES, selector: true, selectorSymbols: true },
  'up-preload': {
    kind: 'enum',
    values: [
      { label: 'hover', description: 'Preload after the user hovers over the link (default).' },
      { label: 'insert', description: 'Preload immediately when the link is inserted into the DOM.' },
      { label: 'reveal', description: 'Preload when the link is scrolled into the viewport.' },
      { label: 'false', description: 'Do not preload this link.' },
    ],
  },
  'up-peel': {
    kind: 'enum',
    values: [
      { label: 'dismiss', description: 'Dismiss overlays obstructing the target layer (default).' },
      { label: 'accept', description: 'Accept overlays obstructing the target layer.' },
      { label: 'false', description: 'Do not peel obstructing overlays.' },
    ],
  },
  'up-revalidate': {
    kind: 'enum',
    values: [
      { label: 'auto', description: 'Revalidate expired cached responses (default).' },
      { label: 'true', description: 'Always revalidate cached content.' },
      { label: 'false', description: 'Never revalidate cached content.' },
    ],
  },
  'up-scroll-behavior': {
    kind: 'enum',
    values: [
      { label: 'instant', description: 'Jump to the position without animating.' },
      { label: 'smooth', description: 'Animate the scroll motion.' },
      { label: 'auto', description: 'Use the CSS scroll-behavior of the viewport.' },
    ],
  },
  'up-fixed': {
    kind: 'enum',
    values: [
      { label: 'top', description: 'The element is fixed to the top edge of the screen.' },
      { label: 'bottom', description: 'The element is fixed to the bottom edge of the screen.' },
    ],
  },
  'up-anchored': { kind: 'enum', values: [{ label: 'right', description: 'The element is anchored to the right edge of the screen.' }] },
  'up-boot': {
    kind: 'enum',
    values: [{ label: 'manual', description: 'Prevent Unpoly from booting automatically.' }],
  },
  'up-match': {
    kind: 'enum',
    values: [
      { label: 'region', description: 'Prefer fragments in the region of the origin element (default).' },
      { label: 'first', description: 'Always update the first matching fragment.' },
    ],
  },
  'up-if-layer': {
    kind: 'enum',
    values: [
      { label: 'current', description: 'Match updates on the element\'s own layer.' },
      { label: 'any', description: 'Match updates on any layer.' },
      { label: 'front', description: 'Match only when the element\'s layer is in front.' },
    ],
  },
  'up-watch-event': {
    kind: 'enum',
    values: [
      { label: 'input', description: 'React while the user is typing (default for most watchers).' },
      { label: 'change', description: 'React when the field loses focus after a change.' },
      { label: 'blur', description: 'React when the field loses focus.' },
    ],
  },
  'up-fail': {
    kind: 'enum',
    values: [{ label: 'false', description: 'Render any response with a matching fragment, even with an error status code.' }],
  },
  'up-target': SELECTOR_ONLY,
  'up-fail-target': SELECTOR_ONLY,
  'up-switch': SELECTOR_ONLY,
  'up-validate': SELECTOR_ONLY,
};

export const LAYER_FIRST_LEVEL: ValueHint[] = [
  { label: 'new', description: 'Open a new overlay.' },
  { label: 'swap', description: 'Replace the current overlay, or open one if none is open.' },
  { label: 'shatter', description: 'Close all overlays and open a new overlay.' },
  { label: 'new modal', description: 'Open a new modal overlay.' },
  { label: 'new drawer', description: 'Open a new drawer overlay.' },
  { label: 'new popup', description: 'Open a new popup overlay.' },
  { label: 'new cover', description: 'Open a new full-screen cover overlay.' },
];

