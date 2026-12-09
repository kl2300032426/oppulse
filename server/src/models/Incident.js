const mongoose = require('mongoose');
const { STATUSES, SEVERITIES, ENVIRONMENTS } = require('../utils/incidentRules');

const { ObjectId } = mongoose.Schema.Types;

// One entry in the incident's history ("what happened and when").
const timelineEntrySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['created', 'status_change', 'note', 'assignment', 'update'],
      required: true,
    },
    message: { type: String, trim: true, maxlength: 1000 },
    from: String,
    to: String,
    author: { type: ObjectId, ref: 'User', required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const incidentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000, default: '' },
    service: { type: String, required: true, trim: true, lowercase: true, maxlength: 60 },
    environment: { type: String, enum: ENVIRONMENTS, default: 'production' },
    severity: { type: String, enum: SEVERITIES, required: true },
    status: { type: String, enum: STATUSES, default: 'open' },
    reporter: { type: ObjectId, ref: 'User', required: true },
    assignee: { type: ObjectId, ref: 'User', default: null },
    resolvedAt: { type: Date, default: null },
    resolutionNote: { type: String, trim: true, maxlength: 1000, default: '' },
    timeline: { type: [timelineEntrySchema], default: [] },
  },
  { timestamps: true }
);

// Indexes for the filters the list page uses most.
incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ assignee: 1, status: 1 });

module.exports = mongoose.model('Incident', incidentSchema);
