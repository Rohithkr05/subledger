import mongoose from 'mongoose';
import {
  BILLING_CYCLES,
  SUBSCRIPTION_CATEGORIES,
  SUBSCRIPTION_STATUSES,
  toMonthlyAmount,
  toYearlyAmount,
  daysUntil,
} from '../utils/billing.js';

const subscriptionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Subscription name is required'],
      trim: true,
      maxlength: [80, 'Subscription name must be at most 80 characters'],
    },
    vendor: {
      type: String,
      trim: true,
      default: '',
      maxlength: [80, 'Vendor name must be at most 80 characters'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than 0'],
      max: [1000000, 'Amount exceeds the supported maximum'],
    },
    currency: {
      type: String,
      uppercase: true,
      trim: true,
      default: 'USD',
      enum: {
        values: ['USD', 'INR', 'EUR', 'GBP', 'CAD', 'AUD'],
        message: 'Unsupported currency code',
      },
    },
    billingCycle: {
      type: String,
      required: [true, 'Billing cycle is required'],
      enum: {
        values: BILLING_CYCLES,
        message: 'Billing cycle must be weekly, monthly, quarterly, or yearly',
      },
      default: 'monthly',
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: SUBSCRIPTION_CATEGORIES,
        message: 'Invalid subscription category',
      },
      default: 'Other',
    },
    nextRenewalDate: {
      type: Date,
      required: [true, 'Next renewal date is required'],
    },
    status: {
      type: String,
      enum: {
        values: SUBSCRIPTION_STATUSES,
        message: 'Status must be active, paused, or cancelled',
      },
      default: 'active',
    },
    autoRenew: {
      type: Boolean,
      default: true,
    },
    paymentMethod: {
      type: String,
      trim: true,
      default: '',
      maxlength: [60, 'Payment method must be at most 60 characters'],
    },
    websiteUrl: {
      type: String,
      trim: true,
      default: '',
      maxlength: [250, 'Website URL must be at most 250 characters'],
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Notes must be at most 500 characters'],
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret) => {
        ret.id = ret._id.toString();
        delete ret._id;
        return ret;
      },
    },
  }
);

subscriptionSchema.virtual('monthlyEquivalent').get(function () {
  return toMonthlyAmount(this.amount, this.billingCycle);
});

subscriptionSchema.virtual('yearlyEquivalent').get(function () {
  return toYearlyAmount(this.amount, this.billingCycle);
});

subscriptionSchema.virtual('daysUntilRenewal').get(function () {
  return daysUntil(this.nextRenewalDate);
});

// Helpful indexes for filtering and upcoming renewal queries
subscriptionSchema.index({ status: 1, nextRenewalDate: 1 });
subscriptionSchema.index({ category: 1 });
subscriptionSchema.index({ name: 'text', vendor: 'text', notes: 'text' });

const Subscription = mongoose.model('Subscription', subscriptionSchema);

export default Subscription;
