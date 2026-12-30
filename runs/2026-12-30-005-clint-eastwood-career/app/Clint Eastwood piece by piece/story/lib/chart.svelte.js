// One drawing of the story's chart: the moving one, or a still per beat. Kit.story calls size() and sets step.
export class Chart {
  #times = 0;
  step = $state('');
  index = $state(0);
  w = $state(0);
  h = $state(0);
  moves = $state(true);
  measured = $state(0); // goes up each time size() runs: a font that arrives late changes no width, but names must be placed again
  phone = $derived(this.w < 560);
  constructor(host, { height, keyed }) {
    this.host = host;
    this.height = height;
    this.keyed = keyed;
    this.size();
  }
  size() {
    this.w = Math.max(280, Math.round(this.host.clientWidth));
    this.h = Math.round(this.height?.(this.w) ?? this.host.clientHeight - (this.keyed ? 30 : 0)); // 30: .kit-legend in kit.css
    this.measured = ++this.#times;
    return this;
  }
}
