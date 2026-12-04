import ReactMarkdown from 'react-markdown';

// Shows the loading / error / result states of an AI action.
function AiResult({ loading, error, result, loadingText = 'Thinking…', onClose }) {
  if (!loading && !error && !result) return null;

  return (
    <div className={`lp-ai-result ${error ? 'is-error' : ''}`} role="status" aria-live="polite">
      {loading && <p className="lp-muted">{loadingText}</p>}
      {error && <p className="lp-error">{error}</p>}
      {result && (
        <>
          <ReactMarkdown>{result}</ReactMarkdown>
          {onClose && (
            <button type="button" className="lp-btn lp-btn-small" onClick={onClose}>
              Dismiss
            </button>
          )}
        </>
      )}
    </div>
  );
}

export default AiResult;
