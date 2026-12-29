<!-- One item. Drawn round 0,0: Things moves it to its place. -->
<script>
  let { standsOut } = $props();
</script>

<circle r={standsOut ? 9 : 6} fill={standsOut ? 'var(--accent)' : 'var(--soft)'} />
