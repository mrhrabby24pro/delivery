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
  formatOutletSummary,
  getLocalDateKey,
  normalizeOutletNames,
  OUTLETS,
  VEHICLE_TYPES,
  type DispatchFormValues,
  type GeneratedSlip,
} from './dispatch';
import { db, handleFirestoreError, OperationType } from './firebase';

const COLLECTION_NAME = 'deliveries';

function sanitizeDeliveryPayload(values: DispatchFormValues): {
  outletNames: string[];
  outletName: string;
  driverName: string;
  vehicleType: string;
  vehicleNumber: string;
} {
  const validSet = new Set<string>(OUTLETS);
  const outletNames = Array.from(
    new Set(
      values.outletNames
        .map((name) => name.trim())
        .filter((name) => validSet.has(name))
    )
  ).slice(0, 10);

  if (outletNames.length < 1) {
    throw new Error('Select at least one outlet.');
  }

  const outletName = formatOutletSummary(outletNames).slice(0, 200);
  const driverName = values.driverName.trim().slice(0, 120);
  const vehicleType = values.vehicleType.trim();
  const vehicleNumber = values.vehicleNumber.trim().toUpperCase().slice(0, 24);

  if (!(VEHICLE_TYPES as readonly string[]).includes(vehicleType)) {
    throw new Error('Invalid vehicle type selected.');
  }
  if (driverName.length < 1) {
    throw new Error('Driver name is required.');
  }
  if (vehicleNumber.length < 2) {
    throw new Error('Vehicle number must be at least 2 characters.');
  }

  return { outletNames, outletName, driverName, vehicleType, vehicleNumber };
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
        const outletNames = normalizeOutletNames(
          data.outletNames,
          data.outletName
        );
        const outletName =
          typeof data.outletName === 'string' && data.outletName.trim()
            ? data.outletName.trim()
            : formatOutletSummary(outletNames);

        if (
          outletNames.length > 0 &&
          typeof data.driverName === 'string' &&
          typeof data.vehicleType === 'string' &&
          typeof data.vehicleNumber === 'string' &&
          typeof data.createdAt === 'string'
        ) {
          items.push({
            id: typeof data.id === 'string' ? data.id : docSnap.id,
            outletName,
            outletNames,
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
