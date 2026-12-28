<script lang="ts">
	// Offset elevation contours around two peaks. The centre line follows the pass.
	function contour(n: number) {
		const points = Array.from({ length: 121 }, (_, i) => {
			const angle = (i * Math.PI) / 60;
			const radius =
				(7 + n * 5) *
				(1 +
					0.12 * Math.sin(angle * 3 + n * 0.028) +
					0.032 * Math.sin(angle * 6 + n * 0.04) +
					0.06 * Math.cos(angle * 4 + 0.4));
			return [
				Math.round(134 + Math.cos(angle) * radius * 1.48 - 0.28 * n),
				Math.round(42 + Math.sin(angle) * radius * 0.68 + 7 * Math.sin(angle * 2 + 0.6))
			].join(',');
		});
		return 'M' + points.join('L') + 'Z';
	}
</script>

<svg class="trail" aria-hidden="true" viewBox="0 0 540 150" fill="none">
	<defs>
		<g id="peak"
			>{#each Array.from({ length: 32 }, (_, index) => index) as i (i)}<path
					d={contour(i)}
					stroke="#8faadc"
					stroke-width={i % 4 === 0 ? 1.15 : 0.74}
					opacity={i % 4 === 0 ? 0.58 : 0.42}
				/>{/each}</g
		>
		<clipPath id="valley"><path d="M0 0H280Q315 60 248 150H0Z" /></clipPath>
		<clipPath id="east"><path d="M280 0H540V150H248Q315 60 280 0" /></clipPath>
	</defs>
	<g clip-path="url(#valley)"
		><use href="#peak" transform="rotate(-18 120 44) translate(12 -15)" /></g
	>
	<g clip-path="url(#east)"><use href="#peak" transform="translate(252 44) rotate(-23 140 32)" /></g
	>
	<path
		d="M68 119 C130 92 135 129 187 99 S175 75 233 58 S293 48 311 68 S371 39 409 43"
		stroke="#315bd3"
		stroke-width="2.5"
		stroke-linecap="round"
		stroke-dasharray="5 6"
	/>
	{#each [[68, 119], [187, 99], [311, 68], [409, 43]] as point (point[0])}
		<circle cx={point[0]} cy={point[1]} r="5" stroke="#2a50cf" stroke-width="2.5" fill="white" />
	{/each}
	<path d="M409 38V14" stroke="#213b83" stroke-width="2.5" stroke-linecap="round" />
	<path d="M410 14q7-4 13 0t14 0l-3 14q-6 3-13 0t-11 0z" fill="#ec6c4b" />
</svg>

<style>
	.trail {
		position: absolute;
		pointer-events: none;
		top: 50%;
		transform: translateY(-50%);
		right: 14%;
		width: 41%;
		mask-image: radial-gradient(ellipse 55% 62% at 51% 50%, #000 50%, transparent 100%);
	}
	@media (max-width: 900px) {
		.trail {
			right: 12%;
			width: 39%;
		}
	}
	@media (max-width: 740px) {
		.trail {
			right: 0;
			top: auto;
			bottom: 12px;
			transform: none;
			width: min(210px, calc(100% - 148px));
			opacity: 0.94;
		}
	}
</style>
