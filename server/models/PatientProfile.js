import mongoose from 'mongoose';
import { BLOOD_GROUPS } from '../utils/bloodCompatibility.js';

const patientProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    dateOfBirth: {
      type: Date,
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other'],
    },
    bloodGroup: {
      type: String,
      enum: BLOOD_GROUPS,
    },
    city: {
      type: String,
      trim: true,
      index: true,
    },
    address: {
      type: String,
      trim: true,
      maxlength: 250,
    },
    emergencyContactName: {
      type: String,
      trim: true,
      maxlength: 100,
    },
    emergencyContactPhone: {
      type: String,
      trim: true,
      maxlength: 25,
    },
    medicalNotes: {
      type: String,
      trim: true,
      maxlength: 600,
    },
  },
  {
    timestamps: true,
  }
);

export const PatientProfile = mongoose.model('PatientProfile', patientProfileSchema);
