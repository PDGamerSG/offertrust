import { html, icon, pageHeading, state } from './core.js';

const STORAGE_KEY = 'offertrust-assistant';
const toolNames = { verify_offer: 'Verified offer', scam_check: 'Scam check', pay_check: 'Pay check', my_offers: 'Your offers' };

export function loadConversation() {
  if (state.assistant) return state.assistant;
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? '[]');
    state.assistant = Array.isArray(saved) ? saved.slice(-20) : [];
  } catch {
    state.assistant = [];
  }
  return state.assistant;
}

export function saveConversation() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state.assistant.slice(-20)));
  } catch {
    // Storage can be unavailable in private windows; the conversation still works for this page view.
  }
}

export function clearConversation() {
  state.assistant = [];
  saveConversation();
}

function paragraphs(text) {
  return text.split(/\n{2,}/).map((block) => html`<p>${block.split('\n').map((line, index) => html`${index ? html`<br>` : ''}${line}`)}</p>`);
}

function messageView(message) {
  if (message.role === 'user') {
    return html`<li class="chat-message user"><span class="sr-only">You said:</span><div class="bubble">${paragraphs(message.content)}</div></li>`;
  }
  return html`<li class="chat-message assistant">
    <span class="chat-avatar" aria-hidden="true">${icon('spark', 16)}</span>
    <div class="bubble"><span class="sr-only">OfferTrust replied:</span>
      ${message.toolCalls?.length > 0 && html`<ul class="tool-trace" aria-label="Checks run">${message.toolCalls.map((call) => html`<li class="${call.ok ? 'ok' : 'error'}">${icon(call.ok ? 'check' : 'warning', 13)} ${toolNames[call.name] ?? call.name}: ${call.summary}</li>`)}</ul>`}
      ${paragraphs(message.content)}
      ${message.actions?.length > 0 && html`<div class="chat-actions">${message.actions.map((action) => html`<a class="button secondary compact" data-link href="${action.href}">${action.label} ${icon('arrow', 14)}</a>`)}</div>`}
      ${message.notice && html`<p class="chat-note">${message.notice}</p>`}
      <p class="chat-source">${message.source === 'model' ? 'Answered with ' + message.model : 'Answered by built-in rules'}</p>
    </div>
  </li>`;
}

export function conversationView(messages, pending = false) {
  return html`${messages.map(messageView)}
    ${pending && html`<li class="chat-message assistant pending" aria-live="off"><span class="chat-avatar" aria-hidden="true">${icon('spark', 16)}</span><div class="bubble"><span class="typing"><i></i><i></i><i></i></span><span class="sr-only">Working on it</span></div></li>`}`;
}

function suggestions() {
  const code = state.sampleCode ?? 'OT-SAMPLE-D4A2194F7BC2D0';
  return [
    `Is ${code} a real offer?`,
    'A recruiter on WhatsApp wants a ₹2,500 refundable registration fee before my interview. Is that normal?',
    'Is 7 LPA fair for a product designer in Bengaluru with 3 years of experience?',
    'Summarise my offers and tell me what to do next.',
  ];
}

export function assistantPage() {
  const messages = loadConversation();
  return html`
    ${pageHeading('Ask OfferTrust', state.assistantModel
      ? 'Ask about an offer, a recruiter message, or your pay. The assistant runs the right checks for you, written with Claude.'
      : 'Ask about an offer, a recruiter message, or your pay. The assistant runs the right checks for you.',
      messages.length > 0 ? html`<button class="button ghost compact" type="button" data-action="assistant-reset">New conversation</button>` : null)}
    <section class="panel chat-panel" aria-label="Conversation with OfferTrust">
      <ol class="chat-log" id="chat-log" aria-live="polite" aria-relevant="additions">${conversationView(messages)}</ol>
      ${messages.length === 0 && html`<div class="chat-empty">
        <span class="chat-avatar large" aria-hidden="true">${icon('spark', 22)}</span>
        <h2>What would you like to check?</h2>
        <p>Paste an offer code or a recruiter's message, or ask whether your pay is fair. Never paste passwords, OTPs, or bank details.</p>
        <div class="suggestions">${suggestions().map((text) => html`<button class="suggestion" type="button" data-action="assistant-suggest" data-text="${text}">${text}</button>`)}</div>
      </div>`}
      <form class="chat-composer" data-form="assistant">
        <label for="assistant-input" class="sr-only">Your question</label>
        <textarea id="assistant-input" name="message" rows="2" maxlength="4000" required placeholder="Ask about an offer, a message, or your pay" data-enter-submit></textarea>
        <button class="button primary" type="submit" aria-label="Send">${icon('arrow', 18)}</button>
        <p class="form-error" role="alert" hidden></p>
      </form>
    </section>`;
}
