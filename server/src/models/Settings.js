import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      unique: true,
      default: 'workspace',
      immutable: true,
    },
    monthlyBudget: {
      type: Number,
      default: 0,
      min: [0, 'Monthly budget cannot be negative'],
      max: [10000000, 'Monthly budget exceeds supported maximum'],
    },
    budgetCurrency: {
      type: String,
      uppercase: true,
      trim: true,
      default: 'USD',
      enum: ['USD', 'INR', 'EUR', 'GBP', 'CAD', 'AUD'],
    },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.key;
        return ret;
      },
    },
  }
);

const Settings = mongoose.model('Settings', settingsSchema);

export default Settings;

