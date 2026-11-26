import mongoose from 'mongoose';

const settingSchema = mongoose.Schema(
  {
    storeName: {
      type: String,
      default: 'All-in-One Store',
    },
    storeDescription: {
      type: String,
      default: 'One Store. Everything You Need.',
    },
    contactEmail: {
      type: String,
      default: 'support@allinone.com',
    },
    phone: {
      type: String,
      default: '+1 234 567 8900',
    },
    address: {
      type: String,
      default: '123 Main Street, City, Country',
    },
    defaultShippingCharge: {
      type: Number,
      default: 10,
    },
    freeShippingThreshold: {
      type: Number,
      default: 50,
    },
    lowStockThreshold: {
      type: Number,
      default: 5,
    },
    banners: [
      {
        title: { type: String, default: '' },
        subtitle: { type: String, default: '' },
        imageUrl: { type: String, default: '' },
        link: { type: String, default: '/products' },
        isActive: { type: Boolean, default: true },
      },
    ],
    flashSale: {
      isActive: { type: Boolean, default: false },
      title: { type: String, default: 'Flash Sale' },
      discountPercent: { type: Number, default: 10, min: 0, max: 90 },
      endTime: { type: Date },
      productIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
    },
  },
  {
    timestamps: true,
  }
);

const Setting = mongoose.model('Setting', settingSchema);

export default Setting;
