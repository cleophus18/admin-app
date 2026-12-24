import { FieldValue, getFirestore } from 'firebase-admin/firestore';

export async function createEnquiry(input) {
  const reference = await getFirestore().collection('contactEnquiries').add({
    ...input,
    status: 'new',
    emailNotificationStatus: 'pending',
    createdAt: FieldValue.serverTimestamp()
  });
  return reference.id;
}

export function setEnquiryNotificationStatus(enquiryId, status, errorCode) {
  return getFirestore().collection('contactEnquiries').doc(enquiryId).update({
    emailNotificationStatus: status,
    ...(errorCode ? { emailNotificationErrorCode: errorCode } : {}),
    emailNotificationUpdatedAt: FieldValue.serverTimestamp()
  });
}
