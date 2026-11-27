import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  db,
  handleFirestoreError,
  OperationType,
  provisionEmployeeAuthAccount,
  sendEmployeePasswordReset,
} from '../lib/firebase';
import type {
  AdminUser,
  AttendanceRecord,
  Employee,
  LeaveRequest,
  LeaveStatus,
  LeaveType,
  PayrollItem,
  PayrollRun,
  Position,
  WorkSchedule,
} from '../types/hrm';
import { calculateInclusiveDays, getTodayDateKey, isLateClockIn } from '../utils/dateFormat';

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function ensureAdminProfile(uid: string, email: string, name: string): Promise<void> {
  const path = `admins/${uid}`;
  try {
    const ref = doc(db, 'admins', uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Omit<AdminUser, 'createdAt'> & { createdAt: unknown } = {
        uid,
        email: email.slice(0, 160),
        name: (name || 'Administrator').slice(0, 120),
        role: 'superadmin',
        createdAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function ensureDefaultWorkSchedule(): Promise<void> {
  const path = 'workSchedules/default';
  try {
    const ref = doc(db, 'workSchedules', 'default');
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: 'default',
        workDays: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'],
        startTime: '08:00',
        endTime: '17:00',
        lateToleranceMinutes: 15,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Real-time Subscriptions ---

export function subscribePositions(onData: (items: Position[]) => void): Unsubscribe {
  const path = 'positions';
  const q = query(collection(db, path), orderBy('title', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Position));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeEmployees(onData: (items: Employee[]) => void): Unsubscribe {
  const path = 'employees';
  const q = query(collection(db, path), orderBy('fullName', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as Employee));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeSingleEmployee(
  uid: string,
  onData: (emp: Employee | null) => void
): Unsubscribe {
  const path = `employees/${uid}`;
  return onSnapshot(
    doc(db, 'employees', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as Employee) : null);
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export function subscribeWorkSchedule(onData: (schedule: WorkSchedule | null) => void): Unsubscribe {
  const path = 'workSchedules/default';
  return onSnapshot(
    doc(db, 'workSchedules', 'default'),
    (snap) => {
      onData(snap.exists() ? (snap.data() as WorkSchedule) : null);
    },
    (error) => handleFirestoreError(error, OperationType.GET, path)
  );
}

export function subscribeAllAttendance(onData: (items: AttendanceRecord[]) => void): Unsubscribe {
  const path = 'attendance';
  const q = query(collection(db, path), orderBy('dateKey', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as AttendanceRecord));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeEmployeeAttendance(
  employeeUid: string,
  onData: (items: AttendanceRecord[]) => void
): Unsubscribe {
  const path = 'attendance';
  const q = query(collection(db, path), where('employeeUid', '==', employeeUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as AttendanceRecord)
        .sort((a, b) => b.dateKey.localeCompare(a.dateKey));
      onData(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeAllLeaves(onData: (items: LeaveRequest[]) => void): Unsubscribe {
  const path = 'leaveRequests';
  const q = query(collection(db, path), orderBy('startDate', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as LeaveRequest));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribeEmployeeLeaves(
  employeeUid: string,
  onData: (items: LeaveRequest[]) => void
): Unsubscribe {
  const path = 'leaveRequests';
  const q = query(collection(db, path), where('employeeUid', '==', employeeUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as LeaveRequest)
        .sort((a, b) => b.startDate.localeCompare(a.startDate));
      onData(list);
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

export function subscribePayrollRuns(onData: (items: PayrollRun[]) => void): Unsubscribe {
  const path = 'payrollRuns';
  const q = query(collection(db, path), orderBy('startDate', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as PayrollRun));
    },
    (error) => handleFirestoreError(error, OperationType.LIST, path)
  );
}

// --- Positions CRUD ---

export async function createPosition(input: {
  title: string;
  department: string;
  defaultDailyRate: number;
  description: string;
}): Promise<string> {
  const id = makeSafeId('pos');
  const path = `positions/${id}`;
  try {
    await setDoc(doc(db, 'positions', id), {
      id,
      title: input.title.trim().slice(0, 120),
      department: input.department.trim().slice(0, 120),
      defaultDailyRate: Math.max(0, Math.round(input.defaultDailyRate)),
      description: input.description.trim().slice(0, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePosition(
  id: string,
  input: {
    title: string;
    department: string;
    defaultDailyRate: number;
    description: string;
  }
): Promise<void> {
  const path = `positions/${id}`;
  try {
    await updateDoc(doc(db, 'positions', id), {
      title: input.title.trim().slice(0, 120),
      department: input.department.trim().slice(0, 120),
      defaultDailyRate: Math.max(0, Math.round(input.defaultDailyRate)),
      description: input.description.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePosition(id: string): Promise<void> {
  const path = `positions/${id}`;
  try {
    await deleteDoc(doc(db, 'positions', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Employees & ESS Credential Provisioning ---

export interface EmployeeFormInput {
  nik: string;
  fullName: string;
  email: string;
  phone: string;
  positionId: string;
  positionTitle: string;
  department: string;
  dailyRate: number;
  joinDate: string;
  status: 'aktif' | 'nonaktif';
  annualLeaveQuota: number;
  essPassword?: string;
}

export async function createEmployeeWithESS(
  input: EmployeeFormInput,
  skipAuthIfDisabled = false
): Promise<{ uid: string; essProvisioned: boolean; authErrorCode?: string }> {
  let uid = '';
  let essEnabled = false;
  let essProvisionedAt = '';

  if (input.essPassword && input.essPassword.length >= 6) {
    try {
      const authResult = await provisionEmployeeAuthAccount(input.email, input.essPassword);
      uid = authResult.uid;
      essEnabled = true;
      essProvisionedAt = new Date().toISOString();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/operation-not-allowed' && skipAuthIfDisabled) {
        uid = makeSafeId('emp');
        essEnabled = false;
        essProvisionedAt = '';
      } else {
        throw err;
      }
    }
  } else {
    uid = makeSafeId('emp');
  }

  const path = `employees/${uid}`;
  try {
    await setDoc(doc(db, 'employees', uid), {
      uid,
      nik: input.nik.trim().slice(0, 40),
      fullName: input.fullName.trim().slice(0, 120),
      email: input.email.trim().toLowerCase().slice(0, 160),
      phone: input.phone.trim().slice(0, 32),
      positionId: input.positionId,
      positionTitle: input.positionTitle.trim().slice(0, 120),
      department: input.department.trim().slice(0, 120),
      dailyRate: Math.max(0, Math.round(input.dailyRate)),
      joinDate: input.joinDate,
      status: input.status,
      essEnabled,
      essProvisionedAt,
      annualLeaveQuota: Math.max(0, Math.min(60, Math.round(input.annualLeaveQuota))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { uid, essProvisioned: essEnabled };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function activatePendingEmployeeESS(
  existingEmp: Employee,
  newEmail: string,
  password: string
): Promise<string> {
  const { uid } = await provisionEmployeeAuthAccount(newEmail, password);
  const newPath = `employees/${uid}`;
  try {
    await setDoc(doc(db, 'employees', uid), {
      uid,
      nik: existingEmp.nik,
      fullName: existingEmp.fullName,
      email: newEmail.trim().toLowerCase().slice(0, 160),
      phone: existingEmp.phone,
      positionId: existingEmp.positionId,
      positionTitle: existingEmp.positionTitle,
      department: existingEmp.department,
      dailyRate: existingEmp.dailyRate,
      joinDate: existingEmp.joinDate,
      status: existingEmp.status,
      essEnabled: true,
      essProvisionedAt: new Date().toISOString(),
      annualLeaveQuota: existingEmp.annualLeaveQuota,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (existingEmp.uid !== uid) {
      await deleteDoc(doc(db, 'employees', existingEmp.uid));
    }
    return uid;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, newPath);
  }
}

export async function updateEmployee(uid: string, input: EmployeeFormInput): Promise<void> {
  const path = `employees/${uid}`;
  try {
    await updateDoc(doc(db, 'employees', uid), {
      nik: input.nik.trim().slice(0, 40),
      fullName: input.fullName.trim().slice(0, 120),
      email: input.email.trim().toLowerCase().slice(0, 160),
      phone: input.phone.trim().slice(0, 32),
      positionId: input.positionId,
      positionTitle: input.positionTitle.trim().slice(0, 120),
      department: input.department.trim().slice(0, 120),
      dailyRate: Math.max(0, Math.round(input.dailyRate)),
      joinDate: input.joinDate,
      status: input.status,
      annualLeaveQuota: Math.max(0, Math.min(60, Math.round(input.annualLeaveQuota))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteEmployeeRecord(uid: string): Promise<void> {
  const path = `employees/${uid}`;
  try {
    await deleteDoc(doc(db, 'employees', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function triggerEmployeePasswordReset(email: string): Promise<void> {
  await sendEmployeePasswordReset(email);
}

// --- Work Schedule ---

export async function saveWorkSchedule(input: {
  workDays: string[];
  startTime: string;
  endTime: string;
  lateToleranceMinutes: number;
}): Promise<void> {
  const path = 'workSchedules/default';
  try {
    await setDoc(doc(db, 'workSchedules', 'default'), {
      id: 'default',
      workDays: input.workDays.length > 0 ? input.workDays : ['Sen', 'Sel', 'Rab', 'Kam', 'Jum'],
      startTime: input.startTime,
      endTime: input.endTime,
      lateToleranceMinutes: Math.max(0, Math.min(240, Math.round(input.lateToleranceMinutes))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Attendance (Selfie Clock-In / Clock-Out) ---

export async function clockInWithSelfie(
  employee: Employee,
  selfieDataUrl: string,
  schedule: WorkSchedule | null
): Promise<void> {
  const dateKey = getTodayDateKey();
  const id = `${employee.uid}_${dateKey}`;
  const path = `attendance/${id}`;
  const nowIso = new Date().toISOString();

  const late = schedule
    ? isLateClockIn(nowIso, schedule.startTime, schedule.lateToleranceMinutes)
    : false;

  try {
    await setDoc(doc(db, 'attendance', id), {
      id,
      employeeUid: employee.uid,
      employeeName: employee.fullName.slice(0, 120),
      positionTitle: employee.positionTitle.slice(0, 120),
      dateKey,
      clockInAt: nowIso,
      clockInSelfie: selfieDataUrl.slice(0, 150000),
      clockOutAt: '',
      clockOutSelfie: '',
      status: late ? 'terlambat' : 'hadir',
      dailyRateSnapshot: employee.dailyRate,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function clockOutWithSelfie(
  recordId: string,
  selfieDataUrl: string
): Promise<void> {
  const path = `attendance/${recordId}`;
  try {
    await updateDoc(doc(db, 'attendance', recordId), {
      clockOutAt: new Date().toISOString(),
      clockOutSelfie: selfieDataUrl.slice(0, 150000),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Leave Requests ---

export async function submitLeaveRequest(
  employee: Employee,
  input: {
    type: LeaveType;
    startDate: string;
    endDate: string;
    reason: string;
  }
): Promise<string> {
  const id = makeSafeId('leave');
  const path = `leaveRequests/${id}`;
  const totalDays = calculateInclusiveDays(input.startDate, input.endDate);

  try {
    await setDoc(doc(db, 'leaveRequests', id), {
      id,
      employeeUid: employee.uid,
      employeeName: employee.fullName.slice(0, 120),
      positionTitle: employee.positionTitle.slice(0, 120),
      type: input.type,
      startDate: input.startDate,
      endDate: input.endDate,
      totalDays,
      reason: input.reason.trim().slice(0, 500),
      status: 'menunggu',
      reviewNote: '',
      reviewedBy: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cancelLeaveRequest(leaveId: string): Promise<void> {
  const path = `leaveRequests/${leaveId}`;
  try {
    await deleteDoc(doc(db, 'leaveRequests', leaveId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function reviewLeaveRequest(
  leaveId: string,
  status: Exclude<LeaveStatus, 'menunggu'>,
  reviewNote: string,
  reviewedBy: string
): Promise<void> {
  const path = `leaveRequests/${leaveId}`;
  try {
    await updateDoc(doc(db, 'leaveRequests', leaveId), {
      status,
      reviewNote: reviewNote.trim().slice(0, 300),
      reviewedBy: reviewedBy.trim().slice(0, 120),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- Payroll Runs ---

export async function savePayrollRun(input: {
  periodLabel: string;
  startDate: string;
  endDate: string;
  items: PayrollItem[];
  status: 'draft' | 'final';
  createdBy: string;
}): Promise<string> {
  const id = makeSafeId('pay');
  const path = `payrollRuns/${id}`;
  const totalEmployees = input.items.length;
  const totalPresentDays = input.items.reduce((sum, i) => sum + i.presentDays, 0);
  const totalPayout = input.items.reduce((sum, i) => sum + i.totalSalary, 0);

  try {
    await setDoc(doc(db, 'payrollRuns', id), {
      id,
      periodLabel: input.periodLabel.trim().slice(0, 80),
      startDate: input.startDate,
      endDate: input.endDate,
      totalEmployees,
      totalPresentDays,
      totalPayout,
      status: input.status,
      items: input.items.slice(0, 200),
      createdBy: input.createdBy.trim().slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function finalizePayrollRun(runId: string): Promise<void> {
  const path = `payrollRuns/${runId}`;
  try {
    await updateDoc(doc(db, 'payrollRuns', runId), {
      status: 'final',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePayrollRun(runId: string): Promise<void> {
  const path = `payrollRuns/${runId}`;
  try {
    await deleteDoc(doc(db, 'payrollRuns', runId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
