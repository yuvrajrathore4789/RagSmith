import mongoose from 'mongoose';

const conversationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, default: 'New chat', maxlength: 120 },

    //added recently
    summary: { type: String, default: '', maxlength: 3000 }, // rolling summary of older messages
    summarizedCount: { type: Number, default: 0 }, // how many messages the summary already covers
    //till here

    
  },
  { timestamps: true }
);
conversationSchema.index({ userId: 1, updatedAt: -1 });

export default mongoose.model('Conversation', conversationSchema);