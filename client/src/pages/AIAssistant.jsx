import { useState } from 'react';
import { api } from '../api/client';
import './AIAssistant.css';

const suggestions = [
  'List all my warehouses.',
  'Find MCP Test Warehouse and check its stock.',
  'Which products are running low on stock?',
  'Summarize my warehouse inventory.'
];

export default function AIAssistant() {
  const [message, setMessage] = useState('');
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);

  async function decideApproval(index, approval, action) {
    if (busy) return;

    setBusy(true);

    setMessages(current => current.map((item, i) =>
      i === index
        ? { ...item, approvalStatus: 'processing' }
        : item
    ));

    try {
      const result = await api(`/ai/${action}`, {
        method: 'POST',
        body: JSON.stringify({
          approvalId: approval.approvalId
        })
      });

      if (action === 'confirm' && !result.success) {
        throw new Error('Movement could not be verified');
      }

      setMessages(current => current.map((item, i) =>
        i === index
          ? {
              ...item,
              approvalStatus:
                action === 'confirm' ? 'confirmed' : 'cancelled',
              movementResult: result.result
            }
          : item
      ));

    } catch (error) {
      setMessages(current => current.map((item, i) =>
        i === index
          ? {
              ...item,
              approvalStatus: 'failed',
              approvalError: error.message
            }
          : item
      ));
    } finally {
      setBusy(false);
    }
  }

  async function send(text) {
    const question = text.trim();

    if (!question || busy) return;

    setBusy(true);
    setMessage('');

    setMessages(current => [
      ...current,
      { role: 'user', text: question }
    ]);

    try {
      const result = await api('/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: question })
      });

      setMessages(current => [
        ...current,
        {
          role: 'assistant',
          text: result.answer,
          trace: result.trace || [],
          tools: result.discoveredTools || [],
          approval: result.approval || null,
          approvalStatus: 'pending'
        }
      ]);

    } catch (error) {
      setMessages(current => [
        ...current,
        {
          role: 'error',
          text: error.message
        }
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="stockly-ai">
      <header className="ai-hero">
        <div className="ai-kicker">
          STOCKLY INTELLIGENCE
        </div>

        <h1>AI Assistant</h1>

        <p>
          Ask questions about your inventory,
          products and warehouses.
        </p>

        <div className="ai-tags">
          <span>Gemini AI</span>
          <span>MCP Connected</span>
          <span>Human-approved writes</span>
        </div>
      </header>

      <div className="ai-chat">
        {!messages.length && (
          <div className="ai-welcome">
            <div className="ai-symbol">AI</div>
            <h2>How can I help you today?</h2>
            <p>
              Explore your warehouse data using
              natural language.
            </p>

            <div className="ai-suggestions">
              {suggestions.map(text => (
                <button
                  key={text}
                  disabled={busy}
                  onClick={() => send(text)}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="ai-messages" aria-live="polite">
          {messages.map((item, index) => (
            <article
              key={index}
              className={`ai-message ${item.role}`}
            >
              <strong>
                {item.role === 'user'
                  ? 'You'
                  : item.role === 'error'
                  ? 'Request failed'
                  : 'Stockly AI'}
              </strong>

              <p>{item.text}</p>

              {!!item.trace?.length && (
                <details className="ai-trace" open>
                  <summary>
                    Execution trace · {item.trace.length} calls
                  </summary>

                  {item.trace.map((step, i) => (
                    <div className="ai-tool" key={i}>
                      <span>
                        {step.success ? '✓' : '✕'}
                      </span>
                      <code>{step.tool}</code>
                      <small>
                        {JSON.stringify(step.arguments)}
                      </small>
                    </div>
                  ))}
                </details>
              )}

              {item.approval && (
                <div className="ai-approval">
                  <h3>Review stock movement</h3>

                  <dl>
                    <dt>Warehouse</dt>
                    <dd>{item.approval.warehouseName}</dd>

                    <dt>Product</dt>
                    <dd>{item.approval.productName}</dd>

                    <dt>Operation</dt>
                    <dd>{item.approval.operation.type}</dd>

                    <dt>Quantity</dt>
                    <dd>{item.approval.operation.quantity}</dd>

                    <dt>Note</dt>
                    <dd>{item.approval.operation.note || 'None'}</dd>
                  </dl>

                  {item.approvalStatus === 'pending' && (
                    <>
                      <p>
                        This changes inventory.
                        Approval expires after two minutes.
                      </p>

                      <div className="ai-approval-actions">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => decideApproval(
                            index, item.approval, 'cancel'
                          )}
                        >
                          Cancel
                        </button>

                        <button
                          type="button"
                          className="ai-confirm"
                          disabled={busy}
                          onClick={() => decideApproval(
                            index, item.approval, 'confirm'
                          )}
                        >
                          Confirm operation
                        </button>
                      </div>
                    </>
                  )}

                  {item.approvalStatus === 'processing' && (
                    <p>Processing approval...</p>
                  )}

                  {item.approvalStatus === 'confirmed' && (
                    <p className="ai-approved">
                      Movement completed successfully.
                      New quantity: {item.movementResult?.newQuantity}
                    </p>
                  )}

                  {item.approvalStatus === 'cancelled' && (
                    <p>Operation cancelled. No movement executed.</p>
                  )}

                  {item.approvalStatus === 'failed' && (
                    <p className="ai-approval-error">
                      {item.approvalError}.
                      Check inventory before requesting another movement.
                    </p>
                  )}
                </div>
              )}

              {!!item.tools?.length && (
                <small className="ai-discovery">
                  {item.tools.length} MCP tools discovered
                </small>
              )}
            </article>
          ))}

          {busy && (
            <div className="ai-thinking">
              <span className="ai-spinner"/>
              Discovering tools and analyzing data...
            </div>
          )}
        </div>

        <form
          className="ai-form"
          onSubmit={event => {
            event.preventDefault();
            send(message);
          }}
        >
          <input
            aria-label="Ask Stockly AI"
            placeholder="Ask about your inventory..."
            value={message}
            maxLength={2000}
            disabled={busy}
            onChange={event => setMessage(event.target.value)}
          />

          <button
            type="submit"
            disabled={busy || !message.trim()}
          >
            {busy ? 'Thinking...' : 'Send'}
          </button>
        </form>

        <footer className="ai-footer">
          Powered by Gemini and Model Context Protocol.
          Demo company only. Verify important results.
        </footer>
      </div>
    </section>
  );
}
