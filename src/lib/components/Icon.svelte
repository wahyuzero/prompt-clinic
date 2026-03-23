<!-- PromptClinic — Lightweight inline SVG icons (Lucide-style) -->
<script lang="ts">
	let { 
		name, 
		size = 16, 
		class: className = '',
		strokeWidth = 2,
		...rest 
	}: { 
		name: string; 
		size?: number; 
		class?: string;
		strokeWidth?: number;
	} = $props();
</script>

<svg 
	xmlns="http://www.w3.org/2000/svg" 
	width={size} 
	height={size} 
	viewBox="0 0 24 24" 
	fill="none" 
	stroke="currentColor" 
	stroke-width={strokeWidth} 
	stroke-linecap="round" 
	stroke-linejoin="round" 
	class="icon {className}"
	aria-hidden="true"
	{...rest}
>
	{#if name === 'monitor'}
		<rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
		<line x1="8" y1="21" x2="16" y2="21"></line>
		<line x1="12" y1="17" x2="12" y2="21"></line>
	{:else if name === 'paintbrush'}
		<path d="M18.37 2.63 14 7l-1.59-1.59a2 2 0 0 0-2.82 0L8 7l9 9 1.59-1.59a2 2 0 0 0 0-2.82L17 10l4.37-4.37a2.12 2.12 0 1 0-3-3Z"></path>
		<path d="M9 8c-2 3-4 3.5-7 4l8 10c2-1 6-5 6-7"></path>
	{:else if name === 'pen'}
		<path d="M12 20h9"></path>
		<path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"></path>
	{:else if name === 'image'}
		<rect width="18" height="18" x="3" y="3" rx="2" ry="2"></rect>
		<circle cx="9" cy="9" r="2"></circle>
		<path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"></path>
	{:else if name === 'megaphone'}
		<path d="m3 11 18-5v12L3 13v-2z"></path>
		<path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"></path>
	{:else if name === 'bot'}
		<path d="M12 8V4H8"></path>
		<rect width="16" height="12" x="4" y="8" rx="2"></rect>
		<path d="M2 14h2"></path>
		<path d="M20 14h2"></path>
		<path d="M15 13v2"></path>
		<path d="M9 13v2"></path>
	{:else if name === 'globe'}
		<circle cx="12" cy="12" r="10"></circle>
		<line x1="2" y1="12" x2="22" y2="12"></line>
		<path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
	{:else if name === 'message-circle'}
		<path d="m3 21 1.9-5.7a8.5 8.5 0 1 1 3.8 3.8z"></path>
	{:else if name === 'zap'}
		<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
	{:else if name === 'stethoscope'}
		<path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3"></path>
		<path d="M8 15v1a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2H8"></path>
	{:else if name === 'user'}
		<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"></path>
		<circle cx="12" cy="7" r="4"></circle>
	{:else if name === 'pin'}
		<path d="M12 17v5"></path>
		<path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"></path>
	{:else if name === 'clipboard'}
		<rect width="8" height="4" x="8" y="2" rx="1" ry="1"></rect>
		<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"></path>
	{:else if name === 'refresh'}
		<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"></path>
		<path d="M21 3v5h-5"></path>
		<path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"></path>
		<path d="M3 21v-5h5"></path>
	{:else if name === 'coffee'}
		<path d="M17 8h1a4 4 0 1 1 0 8h-1"></path>
		<path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"></path>
		<line x1="6" y1="2" x2="6" y2="4"></line>
		<line x1="10" y1="2" x2="10" y2="4"></line>
		<line x1="14" y1="2" x2="14" y2="4"></line>
	{:else if name === 'clapperboard'}
		<path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3Z"></path>
		<path d="m6.2 5.3 3.1 3.9"></path>
		<path d="m12.4 3.4 3.1 4"></path>
		<path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"></path>
	{:else if name === 'sun'}
		<circle cx="12" cy="12" r="4"></circle>
		<path d="M12 2v2"></path><path d="M12 20v2"></path>
		<path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path>
		<path d="M2 12h2"></path><path d="M20 12h2"></path>
		<path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path>
	{:else if name === 'moon'}
		<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>
	{:else if name === 'check'}
		<polyline points="20 6 9 17 4 12"></polyline>
	{/if}
</svg>

<style>
	.icon {
		display: inline-block;
		vertical-align: middle;
		flex-shrink: 0;
	}
</style>
