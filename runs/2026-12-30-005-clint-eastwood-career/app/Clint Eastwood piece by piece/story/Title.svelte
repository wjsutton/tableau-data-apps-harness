<!-- Title screen: the name, the hook and his face from Rawhide in 77 pieces, a few of them lifting away. -->
<script>
  import rawhide from './media/rawhide.jpg';
  const uid = $props.id();
  // Pieces that lift off the top right corner: column, row, move across, move up, tilt.
  const LIFTED = [[6, 0, 34, -20, 11], [5, 0, 8, -34, -7], [6, 1, 44, -6, -12], [6, 3, 26, -2, 8]];
  const pieces = Array.from({ length: 77 }, (_, i) => {
    const col = i % 7;
    const row = Math.floor(i / 7);
    const lift = LIFTED.find(([c, r]) => c === col && r === row);
    return { col, row, x: col * 84 + (lift?.[2] ?? 0), y: row * 84 + (lift?.[3] ?? 0), tilt: lift?.[4] ?? 0 };
  });
</script>

<header class="kit-title">
  <div>
    <h1>Clint Eastwood, piece by piece</h1>
    <p class="kit-hook" id="{uid}-hook">You know the squint. Guess what was still ahead of him at 60.</p>
    <p class="stand">Born 1930, died 2026. 77 pieces, each a film or TV series he made.</p>
  </div>
  <div class="kit-title-picture" data-faces="front">
    <svg viewBox="-4 -42 660 966" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Clint Eastwood in Rawhide, his face cut into 77 square pieces" aria-describedby="{uid}-hook">
      <defs><image id="{uid}-face" width="560" height="880" preserveAspectRatio="none" href={rawhide} /></defs>
      {#each pieces as p (`${p.col}.${p.row}`)}
        <svg x={p.x} y={p.y} width="80" height="80" viewBox="{p.col * 80} {p.row * 80} 80 80" style:transform="rotate({p.tilt}deg)" style:transform-origin="{p.x + 40}px {p.y + 40}px" overflow="hidden">
          <use href="#{uid}-face" />
        </svg>
      {/each}
    </svg>
  </div>
  <a class="kit-cue" href="#story">See what he made</a>
</header>
