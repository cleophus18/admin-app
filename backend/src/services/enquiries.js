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

export async function listBusinessEnquiries(businessId, limit = 25, firestore = getFirestore()) {
  const snapshot = await firestore.collection('contactEnquiries')
    .where('businessId', '==', businessId)
    .orderBy('createdAt', 'desc')
    .limit(limit)
    .get();

  return snapshot.docs.map((document) => {
    const data = document.data();
    return {
      id: document.id,
      name: data.name ?? '',
      email: data.email ?? '',
      subject: data.subject ?? '',
      message: data.message ?? '',
      status: data.status ?? 'new',
      createdAt: data.createdAt ?? null
    };
  });
}

export function setEnquiryNotificationStatus(enquiryId, status, errorCode) {
  return getFirestore().collection('contactEnquiries').doc(enquiryId).update({
    emailNotificationStatus: status,
    emailNotificationErrorCode: errorCode ?? FieldValue.delete(),
    emailNotificationUpdatedAt: FieldValue.serverTimestamp()
  });
}
