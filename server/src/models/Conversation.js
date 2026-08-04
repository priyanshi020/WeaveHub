import mongoose from 'mongoose';

const { Schema } = mongoose;

const messageSchema = new Schema(
  {
    role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
    content: { type: String, required: true },
    /** Product ids the assistant surfaced with this turn, for follow-up context. */
    productRefs: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    intent: { type: String },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const conversationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    sessionId: { type: String, index: true },
    /** 'assistant' for marketplace chat, 'onboarding' for the guided setup flow. */
    kind: { type: String, enum: ['assistant', 'onboarding'], default: 'assistant' },
    messages: { type: [messageSchema], default: [] },
    /** Partially-collected onboarding answers while the flow is in progress. */
    draft: { type: Schema.Types.Mixed, default: {} },
    completed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

conversationSchema.index({ user: 1, kind: 1, updatedAt: -1 });

export const Conversation = mongoose.model('Conversation', conversationSchema);
export default Conversation;
