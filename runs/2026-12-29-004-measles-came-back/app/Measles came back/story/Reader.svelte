<!-- Reading one mark: hover, tap or arrow keys ring it and name it, in three lines at most. -->
<script>
  import { INK } from './colours.js';
  let { c, read, onPick = null } = $props();
  let chosen = $state(null); // {step, i}: a mark number only means something on its own beat
  let open = $state(false);
  let ringed = $state(false);
  let mark;
  // The tooltip lives in the page, not in the drawing, so it can be placed against the whole screen.
  const tip = document.createElement('div');
  tip.className = 'kit-tip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  $effect(() => {
    document.body.appendChild(tip);
    return () => tip.remove();
  });
  $effect(() => {
    const [title, ...lines] = item.lines;
    const make = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
    tip.replaceChildren(make('strong', title), ...lines.map((line) => make('span', line)));
    tip.hidden = !open;
  });

  // A new beat starts from its own mark again.
  $effect(() => {
    void c.step;
    chosen = null;
    open = false;
    ringed = false;
  });
  const i = $derived(chosen?.step === c.step ? chosen.i : read.start);
  const item = $derived(read.at(i));

  function show() {
    open = true;
    ringed = true;
    requestAnimationFrame(() => {
      if (!mark || matchMedia('(max-width: 859px)').matches) return; // docked at the foot of a phone's screen
      const m = mark.getBoundingClientRect();
      const t = tip.getBoundingClientRect();
      tip.style.left = `${Math.min(Math.max(8, m.x + m.width / 2 - t.width / 2), innerWidth - t.width - 8)}px`;
      tip.style.top = `${m.y - t.height - 10 < 8 ? m.bottom + 10 : m.y - t.height - 10}px`;
    });
  }
  function close() {
    open = false;
    ringed = false;
  }
  function point(event) {
    // Positions count from the top of the drawing, not of the rect that listens, which starts lower.
    const box = event.currentTarget.ownerSVGElement.getBoundingClientRect();
    chosen = { step: c.step, i: read.hit(event.clientX - box.left, event.clientY - box.top) };
  }
  function hover(event) {
    if (event.pointerType !== 'mouse') return;
    point(event);
    show();
  }
  function tap(event) {
    point(event);
    mark.focus({ preventScroll: true });
    show();
    onPick?.(read.at(chosen.i));
  }
  function key(event) {
    if (event.key === 'Escape' && open) {
      event.stopPropagation();
      close();
      return;
    }
    if (onPick && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault();
      onPick(item);
      return;
    }
    if (!event.key.startsWith('Arrow')) return;
    event.preventDefault();
    event.stopPropagation();
    chosen = { step: c.step, i: read.move(i, event.key) };
    show();
  }
  $effect(() => {
    const gone = () => {
      if (document.activeElement !== mark) close();
      else if (open) show();
    };
    addEventListener('scroll', gone, { passive: true });
    return () => removeEventListener('scroll', gone);
  });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<rect x="0" y="30" width={c.w} height={Math.max(0, c.h - 30)} fill="transparent" onpointermove={hover} onpointerleave={close} onclick={tap} />
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
{#if ringed}<rect x={item.box.x + item.box.w / 2 - Math.max(10, item.box.w + 2) / 2} y={item.box.y + item.box.h / 2 - Math.max(10, item.box.h + 2) / 2} width={Math.max(10, item.box.w + 2)} height={Math.max(10, item.box.h + 2)} fill="none" stroke={INK} stroke-width="2" pointer-events="none" />{/if}
<!-- The focusable part is at least 24 by 24, whatever the size of the mark it reads. -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
<rect bind:this={mark} class="cursor" x={item.box.x + item.box.w / 2 - Math.max(24, item.box.w) / 2} y={item.box.y + item.box.h / 2 - Math.max(24, item.box.h) / 2} width={Math.max(24, item.box.w)} height={Math.max(24, item.box.h)} fill="transparent" tabindex="0" role={onPick ? 'button' : 'img'} aria-label={item.lines.join('. ')} onfocus={show} onblur={close} onkeydown={key} pointer-events="none" />
