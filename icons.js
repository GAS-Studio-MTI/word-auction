function icon(name){var p={restart:'<path d="M4 4v6h6M4 10a8.3 8.3 0 1 1 .6 6.1"/>',check:'<path d="m4 12 5 5L20 6"/>',left:'<path d="m15 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',pause:'<path d="M8 5v14M16 5v14" stroke-width="3"/>',play:'<path d="m7 4 13 8-13 8z" fill="currentColor"/>',sound:'<path d="M4 10h4l5-4v12l-5-4H4z"/><path d="M17 9q3 3 0 6"/>',mute:'<path d="M4 10h4l5-4v12l-5-4H4z"/><path d="m17 9 5 6m0-6-5 6"/>',gear:'<path d="M9 3h6l1 3 3 1 3-1 2 4-2 2v3l2 2-2 4-3-1-3 1-1 3H9l-1-3-3-1-3 1-2-4 2-2v-3L0 10l2-4 3 1 3-1z"/><circle cx="12" cy="12" r="3"/>',help:'<circle cx="12" cy="12" r="9"/><path d="M9.8 9a2.3 2.3 0 1 1 3.7 1.8c-1 .7-1.5 1.2-1.5 2.4M12 16v.1"/>',home:'<path d="m3 11 9-8 9 8v10h-6v-7H9v7H3z"/>',flame:'<path fill="#ff653d" d="M12 2c1 6-8 8-8 13a8 8 0 0 0 16 0c0-3-1-5-3-7 0 3-1 4-2 4 0-4 0-7-3-10Z"/>',book:'<path d="M4 5q4-2 8 1 4-3 8-1v14q-4-2-8 1-4-3-8-1z"/>'};return '<svg viewBox="0 0 24 24" aria-hidden="true">'+(p[name]||'')+'</svg>'}
const hammer='<svg class="hammer" aria-hidden="true" viewBox="0 0 80 80"><defs><linearGradient id="oak" x2="0" y2="1"><stop stop-color="#ffdf73"/><stop offset=".26" stop-color="#e88a31"/><stop offset=".6" stop-color="#af430a"/><stop offset="1" stop-color="#793004"/></linearGradient><linearGradient id="brass" x2="0" y2="1"><stop stop-color="#fffccb"/><stop offset=".4" stop-color="#ffc419"/><stop offset="1" stop-color="#e49205"/></linearGradient></defs><g transform="rotate(-36 40 40)" stroke="#843006" stroke-width="3"><path d="M34 27h12v43q-6 8-12 0z" fill="url(#oak)"/><rect x="31" y="64" width="18" height="9" rx="4" fill="url(#brass)"/><rect x="12" y="10" width="56" height="29" rx="7" fill="url(#oak)"/><rect x="9" y="7" width="10" height="35" rx="4" fill="url(#brass)"/><rect x="61" y="7" width="10" height="35" rx="4" fill="url(#brass)"/><path d="m40 13 3 7 8 1-6 6 2 8-7-4-7 4 2-8-6-6 8-1Z" fill="#ffeb5e" stroke-width="1"/></g></svg>';

// The single live streak counter uses this badge. Its palette follows the
// earned bonus, with an extra pair of glints for a ten-win run.
const streakPaw=`<svg class="streak-paw" viewBox="0 0 64 72" aria-hidden="true">
  <defs><linearGradient id="streak-flare" x2="0" y2="1">
    <stop stop-color="var(--tip)"/><stop offset=".56" stop-color="var(--fire)"/><stop offset="1" stop-color="var(--ember)"/>
  </linearGradient></defs>
  <path stroke="#421535" stroke-width="5" fill="var(--rim)" d="M30 3C45 10 41 20 46 23Q51 19 50 13C56 19 61 31 61 42C61 58 48 69 32 69C14 69 3 56 3 42Q3 27 13 17Q12 24 17 27C16 16 29 14 30 3Z"/>
  <g stroke="none">
    <path fill="url(#streak-flare)" d="M32 10C40 17 36 24 46 30Q51 27 52 23Q57 32 57 42C57 55 46 65 32 65C16 65 7 54 7 42Q7 34 11 27Q14 33 22 34C18 21 30 21 32 10Z"/>
    <g fill="#fff9d8" stroke="var(--pad)" stroke-width="2.4" transform="rotate(-10 32 44)">
      <ellipse cx="16" cy="41" rx="4.6" ry="6.1" transform="rotate(-25 16 41)"/>
      <ellipse cx="26" cy="33.5" rx="4.8" ry="6.5" transform="rotate(-10 26 33.5)"/>
      <ellipse cx="38" cy="33.5" rx="4.8" ry="6.5" transform="rotate(10 38 33.5)"/>
      <ellipse cx="48" cy="41" rx="4.6" ry="6.1" transform="rotate(25 48 41)"/>
      <path d="M32 42C25 42 17 51 19 56C21 62 27 58 32 58S43 62 45 56C47 51 39 42 32 42Z"/>
    </g>
    <path class="streak-spark" fill="#fff7a4" stroke="#81352f" stroke-width="2" d="M10 1Q11 9 18 10Q11 12 10 19Q9 12 2 10Q9 9 10 1ZM57 46Q58 56 66 57Q58 59 57 68Q55 59 48 57Q55 56 57 46Z"/>
  </g>
</svg>`;
