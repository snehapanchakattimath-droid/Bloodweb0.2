export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const BLOOD_COMPONENTS = [
  'Whole Blood',
  'Packed Red Blood Cells',
  'Platelets',
  'Plasma',
];

// Preliminary RBC / Whole Blood compatibility (recipient -> compatible donor blood groups)
const RBC_COMPATIBILITY = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

// Preliminary Plasma compatibility (ABO inverse of RBC; RhD compatibility noted for clinical review)
const PLASMA_COMPATIBILITY = {
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'A-', 'AB+', 'AB-'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'B-', 'AB+', 'AB-'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+', 'AB-'],
};

// Preliminary Platelet compatibility (prefer ABO identical, with plasma-compatible fallback)
const PLATELET_COMPATIBILITY = {
  'O-': ['O-', 'O+', 'A-', 'B-', 'AB-'],
  'O+': ['O+', 'O-', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'A-', 'AB+', 'AB-'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'B-', 'AB+', 'AB-'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+', 'AB-'],
};

export function getCompatibleBloodGroups(recipientBloodGroup, componentType = 'Packed Red Blood Cells') {
  if (!BLOOD_GROUPS.includes(recipientBloodGroup)) {
    return [];
  }

  if (componentType === 'Plasma') {
    return PLASMA_COMPATIBILITY[recipientBloodGroup] || [recipientBloodGroup];
  }

  if (componentType === 'Platelets') {
    return PLATELET_COMPATIBILITY[recipientBloodGroup] || [recipientBloodGroup];
  }

  // Whole Blood requires exact ABO/Rh match in standard practice, while PRBC supports RBC compatibility
  if (componentType === 'Whole Blood') {
    return [recipientBloodGroup];
  }

  return RBC_COMPATIBILITY[recipientBloodGroup] || [recipientBloodGroup];
}

export const COMPATIBILITY_DISCLAIMER =
  'Preliminary search assistance only. Final donor, component, and patient compatibility must be established by licensed blood bank professionals through required serological testing and cross-matching.';
