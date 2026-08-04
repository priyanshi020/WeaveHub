/**
 * Shared control surface for the AI assistant.
 *
 * Two things need coordinating across the tree: the assistant panel's open state
 * (a product page's "Ask about this fabric" button opens it) and the page context
 * it should reason about (the product currently on screen, so Q&A is grounded in
 * a real record rather than guessed from the conversation).
 */

import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

const AssistantContext = createContext(null);

export function AssistantProvider({ children }) {
  const [open, setOpen] = useState(false);
  /** { id, name } for the product being viewed, or null away from a product page. */
  const [productContext, setProductContext] = useState(null);
  /** A question queued by another component, consumed once the panel mounts. */
  const [pendingQuestion, setPendingQuestion] = useState(null);

  const sessionId = useRef(
    `wh-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`
  );

  const openWith = useCallback((question) => {
    if (question) setPendingQuestion({ text: question, at: Date.now() });
    setOpen(true);
  }, []);

  const consumePending = useCallback(() => {
    setPendingQuestion(null);
  }, []);

  const value = useMemo(
    () => ({
      open,
      setOpen,
      toggle: () => setOpen((v) => !v),
      openWith,
      productContext,
      setProductContext,
      pendingQuestion,
      consumePending,
      sessionId: sessionId.current,
    }),
    [open, openWith, productContext, pendingQuestion, consumePending]
  );

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}

export function useAssistant() {
  const ctx = useContext(AssistantContext);
  if (!ctx) throw new Error('useAssistant must be used inside <AssistantProvider>');
  return ctx;
}

export default AssistantContext;
