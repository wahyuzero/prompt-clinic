<script lang="ts">
	import { t } from '$lib/i18n';
	import { appStore } from '$lib/stores/app';
	import Icon from '$lib/components/Icon.svelte';
	import type { Domain, TargetModel, VideoSubMode, DialogQuestion, DialogExchange, SplitResult, FollowUpSuggestion } from '$lib/types';

	const domains: { key: Domain; icon: string }[] = [
		{ key: 'coding', icon: 'monitor' },
		{ key: 'design', icon: 'paintbrush' },
		{ key: 'writing', icon: 'pen' },
		{ key: 'image-gen', icon: 'image' },
		{ key: 'marketing', icon: 'megaphone' },
		{ key: 'video', icon: 'clapperboard' },
		{ key: 'chatbot', icon: 'bot' },
		{ key: 'general', icon: 'globe' }
	];

	const models: { key: TargetModel; label: string }[] = [
		{ key: 'general', label: 'Mana aja' },
		{ key: 'chatgpt', label: 'ChatGPT' },
		{ key: 'claude', label: 'Claude' },
		{ key: 'gemini', label: 'Gemini' },
		{ key: 'midjourney', label: 'Midjourney' },
		{ key: 'stable-diffusion', label: 'SD' }
	];

	let promptText = $state('');
	let currentQuestion = $state<DialogQuestion | null>(null);
	let dialogAnswer = $state('');
	let toast = $state({ message: '', visible: false });
	let copiedStep = $state<number | null>(null);
	let isSplitting = $state(false);
	let isExpanded = $state(false);
	let showCoach = $state(false);
	let aiResponseText = $state('');
	let isLoadingFollowUps = $state(false);
	let copiedFollowUp = $state<number | null>(null);
	let isCopied = $state(false);


	function showToast(message: string) {
		toast = { message, visible: true };
		setTimeout(() => { toast = { ...toast, visible: false }; }, 2000);
	}

	async function handleSubmit() {
		if (!promptText.trim()) {
			showToast($t.errors.empty);
			return;
		}
		if (promptText.length > 5000) {
			showToast($t.errors.tooLong);
			return;
		}

		appStore.setPrompt(promptText);
		appStore.setPhase('analyzing');

		try {
			const res = await fetch('/api/analyze', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ prompt: promptText, domain: $appStore.domain !== 'general' ? $appStore.domain : undefined })
			});

			if (res.status === 429) {
				appStore.setError($t.errors.rateLimit);
				return;
			}
			if (!res.ok) {
				appStore.setError($t.errors.generic);
				return;
			}

			const analysis = await res.json();
			appStore.setAnalysis(analysis);

			// Auto-detect domain if user didn't pick one
			if ($appStore.domain === 'general' && analysis.detectedDomain !== 'general') {
				appStore.setDomain(analysis.detectedDomain);
			}

			if ($appStore.mode === 'guided') {
				// Guided mode: ALWAYS tanya dulu, apapun yang analyzer bilang.
				// Tujuannya memang klarifikasi konteks sebelum enhance.
				appStore.setPhase('dialog');
				await fetchNextQuestion(analysis.missingDimensions);
			} else {
				// Quick mode: ikut keputusan analyzer
				await startEnhance();
			}
		} catch {
			appStore.setError($t.errors.generic);
		}
	}

	async function fetchNextQuestion(missingDimensions: string[]) {
		try {
			const res = await fetch('/api/dialog', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					prompt: $appStore.prompt,
					domain: $appStore.domain,
					targetModel: $appStore.targetModel,
					dialogHistory: $appStore.dialogHistory,
					missingDimensions
				})
			});

			if (!res.ok) {
				await startEnhance(); // Fallback: skip dialog
				return;
			}

			const data = await res.json();
			if (data.done) {
				await startEnhance();
			} else {
				currentQuestion = data.question;
			}
		} catch {
			await startEnhance();
		}
	}

	async function handleDialogAnswer(answer: string) {
		if (!currentQuestion || !answer.trim()) return;

		const exchange: DialogExchange = {
			question: currentQuestion,
			answer: answer.trim()
		};
		appStore.addDialogExchange(exchange);
		dialogAnswer = '';
		currentQuestion = null;

		// Fetch next question
		const missing = $appStore.analysis?.missingDimensions || [];
		await fetchNextQuestion(missing);
	}

	async function handleSkipDialog() {
		await startEnhance();
	}

	async function startEnhance() {
		appStore.setPhase('enhancing');
		appStore.setEnhancedPrompt('');
		appStore.setStreaming(true);

		try {
			const res = await fetch('/api/enhance', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					prompt: $appStore.prompt,
					domain: $appStore.domain,
					targetModel: $appStore.targetModel,
					dialogHistory: $appStore.dialogHistory
				})
			});

			if (res.status === 429) {
				appStore.setError($t.errors.rateLimit);
				appStore.setStreaming(false);
				return;
			}
			if (!res.ok) {
				appStore.setError($t.errors.generic);
				appStore.setStreaming(false);
				return;
			}

			const reader = res.body!.getReader();
			const decoder = new TextDecoder();
			let buffer = '';

			while (true) {
				const { done, value } = await reader.read();
				if (done) break;

				buffer += decoder.decode(value, { stream: true });
				const lines = buffer.split('\n');
				buffer = lines.pop() || '';

				for (const line of lines) {
					const trimmed = line.trim();
					if (!trimmed.startsWith('data: ')) continue;
					try {
						const data = JSON.parse(trimmed.slice(6));
						if (data.type === 'text') {
							appStore.appendEnhancedPrompt(data.content);
						} else if (data.type === 'prompt_done') {
							appStore.setStreaming(false);
						} else if (data.type === 'score') {
							appStore.setScores(data.originalScore, data.enhancedScore, data.explanations);
						} else if (data.type === 'done') {
							appStore.setPhase('result');
						} else if (data.type === 'error') {
							appStore.setError(data.content);
						}
					} catch { /* skip */ }
				}
			}
		} catch {
			appStore.setError($t.errors.generic);
			appStore.setStreaming(false);
		}
	}

	/**
	 * Split enhanced prompt into sequential step-prompts.
	 * Called manually by user via button in result actions.
	 */
	async function callSplit() {
		isSplitting = true;
		appStore.setSplitResult(null);
		try {
			const res = await fetch('/api/split', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					prompt: $appStore.prompt,
					enhancedPrompt: $appStore.enhancedPrompt,
					domain: $appStore.domain,
					targetModel: $appStore.targetModel,
					dialogHistory: $appStore.dialogHistory
				})
			});
			if (res.ok) {
				const data = await res.json();
				if (!data.skipped && data.steps) {
					appStore.setSplitResult(data as SplitResult);
				}
			}
		} catch {
			// Non-fatal — show result without steps
		} finally {
			isSplitting = false;
		}
	}

	async function callContinue() {
		if (!aiResponseText.trim()) return;
		isLoadingFollowUps = true;
		appStore.setFollowUps([]);
		try {
			const res = await fetch('/api/continue', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					enhancedPrompt: $appStore.enhancedPrompt,
					aiResponse: aiResponseText,
					domain: $appStore.domain,
					targetModel: $appStore.targetModel,
					originalGoal: $appStore.prompt
				})
			});
			if (res.ok) {
				const data = await res.json();
				if (data.suggestions) {
					appStore.setFollowUps(data.suggestions as FollowUpSuggestion[]);
				}
			}
		} catch { /* non-fatal */ }
		finally { isLoadingFollowUps = false; }
	}

	async function handleCopyFollowUp(prompt: string, idx: number) {
		await navigator.clipboard.writeText(prompt);
		copiedFollowUp = idx;
		setTimeout(() => { copiedFollowUp = null; }, 2000);
	}

	async function handleCopy() {
		await navigator.clipboard.writeText($appStore.enhancedPrompt);
		isCopied = true;
		showToast($t.actions.copied);
		// Copy flash on prompt box
		const box = document.querySelector('.comparison-box.enhanced');
		if (box) { box.classList.add('just-copied'); setTimeout(() => box.classList.remove('just-copied'), 700); }
		setTimeout(() => { isCopied = false; }, 2000);
	}

	async function handleCopyStep(prompt: string, stepNum: number) {
		await navigator.clipboard.writeText(prompt);
		copiedStep = stepNum;
		setTimeout(() => { copiedStep = null; }, 2000);
	}

	async function handleCopyAll() {
		const steps = $appStore.splitResult?.steps;
		if (!steps) return;
		const all = steps.map(s => `## Step ${s.step}: ${s.title}\n\n${s.prompt}`).join('\n\n---\n\n');
		await navigator.clipboard.writeText(all);
		showToast('Semua step tersalin!');
	}

	function handleReset() {
		appStore.reset();
		promptText = '';
		currentQuestion = null;
		dialogAnswer = '';
	}

	function handleRefine() {
		promptText = $appStore.enhancedPrompt;
		appStore.reset();
	}

	function getScoreColor(score: number): string {
		if (score >= 75) return 'var(--color-success)';
		if (score >= 50) return 'var(--color-warning)';
		return 'var(--color-error)';
	}
</script>

<!-- ============ INPUT PHASE ============ -->
{#if $appStore.phase === 'input'}
<section class="input-section anim-fade-in">
	<div class="hero anim-slide-up" style="--anim-delay: 0ms">
		<h1>{$t.hero.title}<br><span class="hero-accent">{$t.hero.titleAccent}</span></h1>
		<p class="hero-subtitle">{$t.hero.subtitle}</p>
	</div>

	<div class="input-card card anim-slide-up" style="--anim-delay: 120ms">
		<textarea
			class="textarea-prompt"
			bind:value={promptText}
			placeholder={$t.hero.placeholder}
			rows="4"
			aria-label={$t.hero.placeholder}
		></textarea>

		<!-- Domain selector -->
		<div class="selector-group" role="group" aria-label={$t.domain.label}>
			<span class="selector-label">{$t.domain.label}</span>
			<div class="chips">
				{#each domains as d}
					<button
						class="chip"
						class:active={$appStore.domain === d.key}
						onclick={() => appStore.setDomain(d.key)}
					>
						<Icon name={d.icon} size={14} /> {$t.domain[d.key]}
					</button>
				{/each}
			</div>
		</div>

		<!-- Video sub-mode selector — only shows when domain = video -->
		{#if $appStore.domain === 'video'}
		<div class="selector-group video-submode" role="group" aria-label="Jenis video">
			<span class="selector-label">Jenis Video</span>
			<div class="chips">
				<button
					class="chip"
					class:active={$appStore.videoSubMode === 'video-gen'}
					onclick={() => appStore.setVideoSubMode('video-gen')}
				>
					{$t.videoMode['video-gen']}
					<span class="chip-desc">{$t.videoMode['video-gen-desc']}</span>
				</button>
				<button
					class="chip"
					class:active={$appStore.videoSubMode === 'video-script'}
					onclick={() => appStore.setVideoSubMode('video-script')}
				>
					{$t.videoMode['video-script']}
					<span class="chip-desc">{$t.videoMode['video-script-desc']}</span>
				</button>
			</div>
		</div>
		{/if}

		<!-- Target model selector -->
		<div class="selector-group" role="group" aria-label={$t.model.label}>
			<span class="selector-label">{$t.model.label}</span>
			<div class="chips">
				{#each models as m}
					<button
						class="chip"
						class:active={$appStore.targetModel === m.key}
						onclick={() => appStore.setTargetModel(m.key)}
					>
						{m.label}
					</button>
				{/each}
			</div>
		</div>

		<!-- Mode toggle -->
		<div class="mode-toggle">
			<button
				class="mode-option"
				class:active={$appStore.mode === 'guided'}
				onclick={() => appStore.setMode('guided')}
			>
				<span class="mode-icon"><Icon name="message-circle" size={18} /></span>
				<span class="mode-label">{$t.mode.guided}</span>
				<span class="mode-desc">{$t.mode.guidedDesc}</span>
			</button>
			<button
				class="mode-option"
				class:active={$appStore.mode === 'quick'}
				onclick={() => appStore.setMode('quick')}
			>
				<span class="mode-icon"><Icon name="zap" size={18} /></span>
				<span class="mode-label">{$t.mode.quick}</span>
				<span class="mode-desc">{$t.mode.quickDesc}</span>
			</button>
		</div>

		<button class="btn-primary submit-btn" onclick={handleSubmit}>
			{$t.actions.submit}
		</button>
	</div>

	{#if $appStore.error}
		<div class="error-msg">{$appStore.error}</div>
	{/if}
</section>

<!-- ============ ANALYZING ============ -->
{:else if $appStore.phase === 'analyzing'}
<section class="loading-section phase-enter" role="status" aria-label="Analyzing prompt">
	<div class="spinner" aria-hidden="true"></div>
	<p class="loading-text">{$t.dialog.thinking}</p>
</section>

<!-- ============ DIALOG PHASE ============ -->
{:else if $appStore.phase === 'dialog'}
<section class="dialog-section phase-enter">
	<div class="dialog-header">
		<button class="btn-secondary" onclick={handleReset}>← Kembali</button>
		<span class="dialog-progress">
			{$t.dialog.progress
				.replace('{current}', String($appStore.dialogHistory.length + 1))
				.replace('{total}', String(Math.min(($appStore.analysis?.missingDimensions?.length || 3) + 1, 5)))}
		</span>
	</div>

	<!-- Dialog history -->
	<div class="dialog-history">
		{#each $appStore.dialogHistory as exchange}
			<div class="dialog-exchange">
				<div class="dialog-q"><Icon name="stethoscope" size={14} /> {exchange.question.question}</div>
				<div class="dialog-a"><Icon name="user" size={14} /> {exchange.answer}</div>
			</div>
		{/each}
	</div>

	<!-- Current question -->
	{#if currentQuestion}
		<div class="dialog-current card anim-scale-in">
			<p class="dialog-question"><Icon name="stethoscope" size={16} /> {currentQuestion.question}</p>
			<div class="dialog-options">
				{#each currentQuestion.options as option}
					<button
						class="chip"
						onclick={() => handleDialogAnswer(option)}
					>
						{option}
					</button>
				{/each}
			</div>
			{#if currentQuestion.allowFreeText}
				<div class="dialog-freetext">
					<input
						type="text"
						class="input-prompt"
						bind:value={dialogAnswer}
						placeholder="Atau ketik jawabanmu sendiri..."
						onkeydown={(e) => { if (e.key === 'Enter') handleDialogAnswer(dialogAnswer); }}
					/>
					<button class="btn-primary" onclick={() => handleDialogAnswer(dialogAnswer)}>
						{$t.actions.sendAnswer}
					</button>
				</div>
			{/if}
		</div>
	{:else}
		<div class="loading-section" style="padding: var(--space-8) 0;" role="status" aria-label="Loading question">
			<div class="spinner" aria-hidden="true"></div>
			<p class="loading-text">{$t.dialog.thinking}</p>
		</div>
	{/if}

	<button class="btn-secondary skip-btn" onclick={handleSkipDialog}>
		{$t.actions.skip}
	</button>
</section>

<!-- ============ ENHANCING PHASE ============ -->
{:else if $appStore.phase === 'enhancing'}
<section class="enhancing-section phase-enter">
	<h2>{$t.result.generating}</h2>
	<div class="streaming-bar"></div>
	<div class="result-prompt card">
		<pre class="prompt-text">{$appStore.enhancedPrompt}<span class="cursor-blink"></span></pre>
	</div>
</section>

<!-- ============ RESULT PHASE ============ -->
{:else if $appStore.phase === 'result'}
<section class="result-section phase-enter">
	<!-- Before / After comparison -->
	<div class="comparison anim-slide-up" style="--anim-delay: 0ms">
		<div class="comparison-col">
			<h3 class="comparison-label">{$t.result.before}</h3>
			<div class="comparison-box original">
				<pre class="prompt-text">{$appStore.prompt}</pre>
			</div>
		</div>
		<div class="comparison-divider">→</div>
		<div class="comparison-col">
			<h3 class="comparison-label">{$t.result.after}</h3>
			<div class="comparison-box enhanced">
				<div class="prompt-box-content" class:collapsed={!isExpanded}>
					<pre class="prompt-text">{$appStore.enhancedPrompt}</pre>
				</div>
				<button class="expand-toggle" onclick={() => isExpanded = !isExpanded}>
					{isExpanded ? '▲ Sembunyikan' : '▼ Tampilkan semua'}
				</button>
			</div>
		</div>
	</div>

	<!-- Actions — di atas score -->
	<div class="result-actions anim-slide-up" style="--anim-delay: 100ms">
		<button class="btn-primary" class:btn-copied={isCopied} onclick={handleCopy}>{#if isCopied}<Icon name="check" size={14} /> {$t.actions.copied}{:else}<Icon name="clipboard" size={14} /> {$t.actions.copy}{/if}</button>
		<button class="btn-secondary" onclick={handleRefine}><Icon name="refresh" size={14} /> {$t.actions.refine}</button>
		<button class="btn-secondary" onclick={handleReset}>{$t.actions.retry}</button>
		{#if ['coding','writing','marketing','design','video'].includes($appStore.domain)}
			<button
				class="btn-secondary split-btn"
				onclick={callSplit}
				disabled={isSplitting}
			>
				{#if isSplitting}
					<span class="spinner spinner-sm"></span> Memecah...
				{:else if $appStore.splitResult}
					🧩 Buat Ulang Step
				{:else}
					🧩 Buat Step Prompts
				{/if}
			</button>
		{/if}
	</div>

	<!-- Score -->
	{#if $appStore.enhancedScore > 0}
	<div class="score-section card anim-slide-up" style="--anim-delay: 200ms">
		<h3>{$t.result.score}</h3>
		<div class="score-row">
			<span class="score-label">{$t.result.scoreOriginal}</span>
			<div class="score-bar">
				<div class="score-bar-fill" style="transform: scaleX({$appStore.originalScore / 100}); background-color: {getScoreColor($appStore.originalScore)};"></div>
			</div>
			<span class="score-value">{$appStore.originalScore}</span>
		</div>
		<div class="score-row">
			<span class="score-label">{$t.result.scoreEnhanced}</span>
			<div class="score-bar">
				<div class="score-bar-fill" style="transform: scaleX({$appStore.enhancedScore / 100}); background-color: {getScoreColor($appStore.enhancedScore)};"></div>
			</div>
			<span class="score-value">{$appStore.enhancedScore}</span>
		</div>
	</div>
	{/if}

	<!-- Explanations -->
	{#if $appStore.explanations.length > 0}
	<div class="explanations card anim-slide-up" style="--anim-delay: 300ms">
		<h3>{$t.result.explanation}</h3>
		{#each $appStore.explanations as exp}
			<div class="explanation-item">
				<div class="explanation-change"><Icon name="pin" size={14} /> {exp.change}</div>
				<div class="explanation-reason">{exp.reason}</div>
			</div>
		{/each}
	</div>
	{/if}

	<!-- Step-by-step prompt chain -->
	{#if $appStore.splitResult && $appStore.splitResult.steps.length > 1}
	<div class="steps-section">
		<div class="steps-header">
			<div>
				<h3>Prompt Chain — {$appStore.splitResult.totalSteps} Step</h3>
				<p class="steps-summary">{$appStore.splitResult.projectSummary}</p>
			</div>
			<button class="btn-secondary" onclick={handleCopyAll}>Salin Semua Step</button>
		</div>
		<div class="steps-list">
			{#each $appStore.splitResult.steps as step, si}
			<div class="step-card" style="--step-idx: {si}">
				<div class="step-header">
					<div class="step-badge">{step.step}</div>
					<div class="step-meta">
						<h4 class="step-title">{step.title}</h4>
						<p class="step-handoff">→ Menghasilkan: {step.handoff}</p>
					</div>
					<button class="btn-secondary step-copy-btn" onclick={() => handleCopyStep(step.prompt, step.step)}>
						{copiedStep === step.step ? '✓ Tersalin' : 'Salin'}
					</button>
				</div>
				<pre class="step-prompt">{step.prompt}</pre>
			</div>
			{/each}
		</div>
	</div>
	{/if}

	<!-- Conversation Continuation Coach -->
	{#if ['coding','writing','marketing','design','video'].includes($appStore.domain)}
	<div class="coach-section card">
		<button class="coach-toggle" onclick={() => showCoach = !showCoach}>
			<h3>💬 Lanjut Percakapan</h3>
			<span class="coach-toggle-hint">{showCoach ? '▲' : '▼'} Punya respons AI? Biar dibuatin follow-up</span>
		</button>

		{#if showCoach}
		<div class="coach-body">
			<p class="coach-desc">Paste respons dari AI di bawah, lalu klik Generate. Kami buatkan lanjutan percakapan yang siap pakai.</p>
			<textarea class="textarea-prompt coach-input" bind:value={aiResponseText} placeholder="Paste respons AI di sini..." rows="5" aria-label="Paste respons AI di sini"></textarea>
			<button class="btn-primary coach-generate-btn" onclick={callContinue} disabled={isLoadingFollowUps || !aiResponseText.trim()}>
				{#if isLoadingFollowUps}
					<span class="spinner spinner-sm"></span> Mikir follow-up...
				{:else}
					Generate Follow-up
				{/if}
			</button>
			{#if $appStore.followUps.length > 0}
			<div class="followup-list">
				{#each $appStore.followUps as fu, idx}
				<div class="followup-card" style="--fu-idx: {idx}">
					<div class="followup-header">
						<span class="followup-icon">{fu.icon}</span>
						<span class="followup-label">{fu.label}</span>
						<button class="btn-secondary step-copy-btn" onclick={() => handleCopyFollowUp(fu.prompt, idx)}>
							{copiedFollowUp === idx ? '✓ Tersalin' : 'Salin'}
						</button>
					</div>
					<p class="followup-prompt">{fu.prompt}</p>
				</div>
				{/each}
			</div>
			{/if}
		</div>
		{/if}
	</div>
	{/if}
</section>
{/if}

<!-- Toast -->
<div class="toast" class:visible={toast.visible} role="alert" aria-live="assertive"><Icon name="check" size={14} /> {toast.message}</div>

<style>
	/* Hero */
	.hero {
		margin-bottom: var(--space-10);
	}

	.hero h1 {
		margin-bottom: var(--space-5);
	}

	.hero-accent {
		color: var(--color-accent);
	}

	.hero-subtitle {
		font-size: var(--text-lg);
		color: var(--color-text-secondary);
		max-width: min(540px, 100%);
		line-height: var(--leading-relaxed);
	}

	/* Input card */
	.input-card {
		display: flex;
		flex-direction: column;
		gap: var(--space-6);
	}

	.selector-group {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.selector-label {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--color-text-secondary);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	/* Mode toggle */
	.mode-toggle {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: var(--space-3);
	}

	.mode-option {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: var(--space-1);
		padding: var(--space-4);
		border: 1.5px solid var(--color-border);
		border-radius: var(--radius-lg);
		text-align: left;
		transition: all var(--duration-fast) var(--ease-out);
		background-color: var(--color-surface);
	}

	.mode-option:hover {
		border-color: var(--color-accent);
	}

	.mode-option.active {
		border-color: var(--color-accent);
		background-color: var(--color-accent-subtle);
	}

	.mode-icon {
		font-size: var(--text-xl);
	}

	.mode-label {
		font-weight: 600;
		font-size: var(--text-base);
	}

	.mode-desc {
		font-size: var(--text-xs);
		color: var(--color-text-muted);
	}

	.submit-btn {
		align-self: flex-start;
		padding: var(--space-4) var(--space-8);
		font-size: var(--text-lg);
	}

	.error-msg {
		margin-top: var(--space-4);
		padding: var(--space-3) var(--space-4);
		background-color: var(--color-error-bg);
		color: var(--color-error);
		border-radius: var(--radius-md);
		font-size: var(--text-sm);
	}

	/* Loading */
	.loading-section {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: var(--space-4);
		padding: var(--space-12) 0;
	}

	.loading-text {
		color: var(--color-text-muted);
		font-style: italic;
	}

	/* Dialog */
	.dialog-section {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.dialog-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-4);
	}

	.dialog-progress {
		font-size: var(--text-sm);
		color: var(--color-text-muted);
	}

	.dialog-history {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.dialog-exchange {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.dialog-q {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
		padding: var(--space-3);
		padding-left: var(--space-4);
		background-color: var(--color-surface-raised);
		border-radius: var(--radius-md);
		border-left: 3px solid var(--color-border-strong);
	}

	.dialog-a {
		font-size: var(--text-sm);
		padding: var(--space-3);
		background-color: var(--color-accent-subtle);
		border-radius: var(--radius-md);
		align-self: flex-end;
		max-width: 80%;
	}

	.dialog-current {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.dialog-question {
		font-size: var(--text-xl);
		font-weight: 600;
	}

	.dialog-options {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.dialog-freetext {
		display: flex;
		gap: var(--space-3);
		align-items: center;
	}

	.dialog-freetext input {
		flex: 1;
	}

	.skip-btn {
		align-self: center;
		margin-top: var(--space-4);
	}

	/* Enhancing */
	.enhancing-section {
		display: flex;
		flex-direction: column;
		gap: var(--space-6);
	}

	.enhancing-section h2 {
		text-align: center;
	}

	/* Result */
	.result-section {
		display: flex;
		flex-direction: column;
		gap: var(--space-12);
	}

	.comparison {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		gap: var(--space-4);
		align-items: start;
	}

	.comparison-col {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.comparison-label {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--color-text-secondary);
		text-transform: uppercase;
		letter-spacing: 0.05em;
	}

	.comparison-box {
		padding: var(--space-4);
		border-radius: var(--radius-lg);
		border: 1.5px solid var(--color-border);
	}

	.comparison-box.original {
		background-color: var(--color-surface-raised);
		opacity: 0.8;
	}

	.comparison-box.enhanced {
		background-color: var(--color-success-bg);
		border-color: var(--color-success);
	}

	.comparison-divider {
		align-self: center;
		font-size: var(--text-2xl);
		color: var(--color-text-muted);
	}

	.prompt-text {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		white-space: pre-wrap;
		word-break: break-word;
		line-height: var(--leading-relaxed);
	}

	.result-prompt {
		max-height: 400px;
		overflow-y: auto;
	}

	/* Score */
	.score-section {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.score-row {
		display: grid;
		grid-template-columns: 60px 1fr 40px;
		align-items: center;
		gap: var(--space-3);
	}

	.score-label {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
	}

	.score-value {
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		text-align: right;
	}

	/* Explanations */
	.explanations {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.explanation-item {
		display: flex;
		flex-direction: column;
		gap: var(--space-1);
		padding-bottom: var(--space-4);
		border-bottom: 1px solid var(--color-border);
	}

	.explanation-item:last-child {
		border-bottom: none;
		padding-bottom: 0;
	}

	.explanation-change {
		font-weight: 600;
		font-size: var(--text-sm);
	}

	.explanation-reason {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
		line-height: var(--leading-relaxed);
	}

	/* Result actions */
	.result-actions {
		display: flex;
		gap: var(--space-3);
		flex-wrap: wrap;
	}

	/* Responsive */
	@media (max-width: 640px) {
		.chips {
			flex-wrap: wrap;
		}

		.comparison {
			grid-template-columns: 1fr;
		}

		.comparison-divider {
			text-align: center;
			padding: 0;
			font-size: var(--text-lg);
			transform: rotate(90deg);
		}

		.mode-toggle {
			grid-template-columns: 1fr;
		}

		.dialog-a {
			max-width: 100%;
		}

		.submit-btn {
			width: 100%;
		}

		.result-actions {
			flex-wrap: wrap;
		}

		.steps-header {
			flex-direction: column;
			gap: var(--space-3);
		}

		.step-header {
			align-items: flex-start;
		}

		.step-handoff {
			white-space: normal;
		}
	}

	/* ━━━━━━━━━━━ Step Cards ━━━━━━━━━━━ */
	.steps-section {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.steps-header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: var(--space-4);
	}

	.steps-header h3 {
		margin-bottom: var(--space-1);
	}

	.steps-summary {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
		line-height: var(--leading-relaxed);
	}

	.steps-list {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.step-card {
		border: 1.5px solid var(--color-border);
		border-radius: var(--radius-lg);
		overflow: hidden;
		background-color: var(--color-surface);
		transition: border-color var(--duration-fast) var(--ease-out);
	}

	.step-card:hover {
		border-color: var(--color-border-strong);
	}

	.step-header {
		display: flex;
		align-items: center;
		gap: var(--space-4);
		padding: var(--space-4) var(--space-5);
		background-color: var(--color-surface-raised);
		border-bottom: 1px solid var(--color-border);
	}

	.step-badge {
		width: 32px;
		height: 32px;
		min-width: 32px;
		border-radius: var(--radius-full);
		background-color: var(--color-accent);
		color: var(--color-accent-text);
		font-weight: 700;
		font-size: var(--text-sm);
		display: flex;
		align-items: center;
		justify-content: center;
		font-family: var(--font-mono);
	}

	.step-meta {
		flex: 1;
		min-width: 0;
	}

	.step-title {
		font-size: var(--text-base);
		font-weight: 600;
		color: var(--color-text);
		margin-bottom: var(--space-1);
	}

	.step-handoff {
		font-size: var(--text-xs);
		color: var(--color-text-muted);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.step-copy-btn {
		padding: var(--space-2) var(--space-3);
		font-size: var(--text-xs);
		white-space: nowrap;
		flex-shrink: 0;
	}

	.step-prompt {
		padding: var(--space-5);
		font-family: var(--font-mono);
		font-size: var(--text-sm);
		white-space: pre-wrap;
		word-break: break-word;
		line-height: var(--leading-relaxed);
		color: var(--color-text);
		max-height: 320px;
		overflow-y: auto;
	}


	/* ━━━━━━━━━━━ Expand / Collapse enhanced box ━━━━━━━━━━━ */
	.prompt-box-content {
		position: relative;
		transition: max-height var(--duration-normal) var(--ease-out);
	}

	.prompt-box-content.collapsed {
		max-height: 150px;
		overflow: hidden;
	}

	.prompt-box-content.collapsed::after {
		content: '';
		position: absolute;
		bottom: 0;
		left: 0;
		right: 0;
		height: 56px;
		background: linear-gradient(to bottom, transparent, var(--color-success-bg));
		pointer-events: none;
	}

	.expand-toggle {
		width: 100%;
		padding: var(--space-2) 0 0;
		font-size: var(--text-xs);
		color: var(--color-text-muted);
		background: none;
		border: none;
		border-top: 1px solid var(--color-border);
		margin-top: var(--space-2);
		cursor: pointer;
		text-align: center;
		transition: color var(--duration-fast) var(--ease-out);
	}

	.expand-toggle:hover {
		color: var(--color-accent);
	}

	/* ━━━━━━━━━━━ Split button ━━━━━━━━━━━ */
	.split-btn {
		margin-left: auto;
		gap: var(--space-2);
		display: flex;
		align-items: center;
	}

	.split-btn:disabled {
		opacity: 0.6;
		cursor: not-allowed;
	}


	/* ━━━━━━━━━━━ Continuation Coach ━━━━━━━━━━━ */
	.coach-section {
		margin-top: var(--space-6);
		padding: 0;
		overflow: hidden;
	}

	.coach-toggle {
		display: flex;
		align-items: center;
		justify-content: space-between;
		width: 100%;
		padding: var(--space-4) var(--space-5);
		background: none;
		border: none;
		cursor: pointer;
		text-align: left;
		transition: background-color var(--duration-fast) var(--ease-out);
	}

	.coach-toggle:hover {
		background-color: var(--color-surface-raised);
	}

	.coach-toggle h3 {
		margin: 0;
		font-size: var(--text-base);
	}

	.coach-toggle-hint {
		font-size: var(--text-xs);
		color: var(--color-text-muted);
	}

	.coach-body {
		padding: 0 var(--space-5) var(--space-5);
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.coach-desc {
		font-size: var(--text-sm);
		color: var(--color-text-secondary);
		line-height: var(--leading-relaxed);
	}

	.coach-input {
		min-height: 100px;
		resize: vertical;
	}

	.coach-generate-btn {
		align-self: flex-start;
		display: flex;
		align-items: center;
		gap: var(--space-2);
	}

	.followup-list {
		display: flex;
		flex-direction: column;
		gap: var(--space-3);
	}

	.followup-card {
		border: 1.5px solid var(--color-border);
		border-radius: var(--radius-md);
		overflow: hidden;
		transition: border-color var(--duration-fast) var(--ease-out);
	}

	.followup-card:hover {
		border-color: var(--color-border-strong);
	}

	.followup-header {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		padding: var(--space-3) var(--space-4);
		background-color: var(--color-surface-raised);
		border-bottom: 1px solid var(--color-border);
	}

	.followup-icon {
		font-size: var(--text-lg);
		line-height: 1;
	}

	.followup-label {
		font-weight: 600;
		font-size: var(--text-sm);
		color: var(--color-text);
		flex: 1;
	}

	.followup-prompt {
		padding: var(--space-4);
		font-size: var(--text-sm);
		line-height: var(--leading-relaxed);
		color: var(--color-text);
		margin: 0;
	}


	/* ━━━━━━━━━━━ Video sub-mode selector ━━━━━━━━━━━ */
	.video-submode {
		padding: var(--space-3) var(--space-4);
		background: var(--color-surface-raised);
		border-radius: var(--radius-md);
		border: 1px solid var(--color-border);
	}

	.video-submode .chips {
		gap: var(--space-3);
	}

	.video-submode .chip {
		flex: 1;
		flex-direction: column;
		gap: 2px;
		padding: var(--space-3) var(--space-4);
		text-align: center;
	}

	.chip-desc {
		display: block;
		font-size: var(--text-xs);
		color: var(--color-text-muted);
		font-weight: 400;
	}

	.chip.active .chip-desc {
		color: var(--color-text-on-accent);
		opacity: 0.8;
	}


	/* ━━━━━━━━━━━ ANIMATIONS (Impeccable /animate) ━━━━━━━━━━━ */

	/* Entrance: fade-in (keyframe in app.css) */
	.anim-fade-in {
		animation: fade-in var(--duration-slow) var(--ease-out) both;
	}

	/* Entrance: slide-up with stagger (keyframe in app.css) */
	.anim-slide-up {
		animation: slide-up var(--duration-slow) var(--ease-out) both;
		animation-delay: var(--anim-delay, 0ms);
	}

	/* Entrance: scale-in for cards (keyframe in app.css) */
	.anim-scale-in {
		animation: scale-in var(--duration-normal) var(--ease-out) both;
	}

	/* Micro: button press */
	.btn-primary:active,
	.btn-secondary:active {
		transform: scale(0.97);
		transition: transform var(--duration-instant) var(--ease-out);
	}

	/* Micro: chip selection pop */
	.chip:active {
		transform: scale(0.95);
		transition: transform var(--duration-instant) var(--ease-out);
	}

	/* Micro: dialog option hover */
	.dialog-options .chip {
		transition: all var(--duration-fast) var(--ease-out);
	}

	.dialog-options .chip:hover {
		transform: translateY(-2px);
		box-shadow: var(--shadow-md);
	}

	/* State: expand/collapse rotation */
	.expand-toggle .toggle-arrow {
		transition: transform var(--duration-normal) var(--ease-out);
		display: inline-block;
	}

	/* State: step card stagger */
	.step-card {
		animation: slide-up var(--duration-slow) var(--ease-out) both;
		animation-delay: calc(var(--step-idx, 0) * var(--duration-instant));
	}

	/* Feedback: copy flash (keyframe in app.css) */
	.result-prompt.just-copied {
		animation: copy-flash var(--duration-spin) var(--ease-out);
	}

	/* Coach section expand */
	.coach-body {
		animation: scale-in var(--duration-normal) var(--ease-out) both;
	}

	/* Follow-up cards stagger */
	.followup-card {
		animation: slide-up var(--duration-normal) var(--ease-out) both;
		animation-delay: calc(var(--fu-idx, 0) * var(--stagger-base));
	}

</style>
