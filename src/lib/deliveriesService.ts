import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  createSlipId,
  getLocalDateKey,
  OUTLETS,
  VEHICLE_TYPES,
  type DispatchFormValues,
  type GeneratedSlip,
} from './dispatch';
import { db, handleFirestoreError, OperationType } from './firebase';

const COLLECTION_NAME = 'deliveries';

function sanitizeDeliveryPayload(values: DispatchFormValues): DispatchFormValues {
  const outletName = values.outletName.trim();
  const driverName = values.driverName.trim().slice(0, 120);
  const vehicleType = values.vehicleType.trim();
  const vehicleNumber = values.vehicleNumber.trim().toUpperCase().slice(0, 24);

  if (!(OUTLETS as readonly string[]).includes(outletName)) {
    throw new Error('Invalid outlet selected.');
  }
  if (!(VEHICLE_TYPES as readonly string[]).includes(vehicleType)) {
    throw new Error('Invalid vehicle type selected.');
  }
  if (driverName.length < 1) {
    throw new Error('Driver name is required.');
  }
  if (vehicleNumber.length < 2) {
    throw new Error('Vehicle number must be at least 2 characters.');
  }

  return { outletName, driverName, vehicleType, vehicleNumber };
}

export function subscribeToDeliveries(
  onData: (deliveries: GeneratedSlip[]) => void,
  onError: (error: Error) => void
): () => void {
  const q = query(
    collection(db, COLLECTION_NAME),
    orderBy('serverCreatedAt', 'desc'),
    limit(200)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items: GeneratedSlip[] = [];
      snapshot.forEach((docSnap) => {
        const data = docSnap.data();
        if (
          typeof data.outletName === 'string' &&
          typeof data.driverName === 'string' &&
          typeof data.vehicleType === 'string' &&
          typeof data.vehicleNumber === 'string' &&
          typeof data.createdAt === 'string'
        ) {
          items.push({
            id: typeof data.id === 'string' ? data.id : docSnap.id,
            outletName: data.outletName,
            driverName: data.driverName,
            vehicleType: data.vehicleType,
            vehicleNumber: data.vehicleNumber,
            createdAt: data.createdAt,
          });
        }
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
      } catch (wrappedError) {
        onError(
          wrappedError instanceof Error
            ? wrappedError
            : new Error(String(wrappedError))
        );
      }
    }
  );
}

export async function createDeliveryRecord(
  values: DispatchFormValues
): Promise<GeneratedSlip> {
  const sanitized = sanitizeDeliveryPayload(values);
  const id = createSlipId();
  const createdAt = new Date().toISOString();
  const dateKey = getLocalDateKey(createdAt);
  const path = `${COLLECTION_NAME}/${id}`;

  try {
    await setDoc(doc(db, COLLECTION_NAME, id), {
      id,
      ...sanitized,
      dateKey,
      createdAt,
      serverCreatedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id,
      ...sanitized,
      createdAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateDeliveryRecord(
  id: string,
  values: DispatchFormValues
): Promise<void> {
  const sanitized = sanitizeDeliveryPayload(values);
  const path = `${COLLECTION_NAME}/${id}`;

  try {
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      ...sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteDeliveryRecord(id: string): Promise<void> {
  const path = `${COLLECTION_NAME}/${id}`;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
