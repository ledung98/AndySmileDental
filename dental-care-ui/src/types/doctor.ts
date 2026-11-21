
export interface BookingTaskResponse {
  // Booking info
  bookingId: string
  bookingCode: string
  bookingStatus: number   // 0=PENDING 1=CONFIRMED 2=CHECKED_IN 3=IN_PROGRESS 4=DONE 5=CANCELLED 6=NO_SHOW
  bookingType: number     // 0=CONSULTATION 1=FIRST_TREATMENT 2=FOLLOW_UP
  bookedAt: string        // LocalDateTime → ISO string
  checkedInAt: string | null
  queueNumber: number | null

  // Payment
  paymentStatus: number   // 0=UNPAID 1=PAID
  paymentMethod: number | null  // 0=OFFLINE 1=VNPAY

  // Schedule info
  scheduledDate: string   // LocalDate → "yyyy-MM-dd"
  startTime: string       // LocalTime → "HH:mm:ss"
  endTime: string
  serviceName: string
  roomName: string | null

  // Patient info
  patientId: string
  patientCode: string
  patientName: string
  patientPhone: string | null
  allergyNote: string | null   // Hiển thị màu cam khi IN_PROGRESS (B18)
}


export interface DoctorScheduleResponse {
  doctorScheduleId: string
  doctorStaffId: string
  doctorFullName: string

  serviceId: number
  serviceName: string
  serviceType: number     // 0=SINGLE 1=BRACES 2=IMPLANT 3=CONSULTATION

  roomId: number | null
  roomName: string | null

  workDate: string        // "yyyy-MM-dd"
  startTime: string       // "HH:mm:ss"
  endTime: string

  maxSlots: number
  currentSlots: number

  status: number          // 0=AVAILABLE 1=FULL 2=LOCKED 3=CANCELLED
  confirmStatus: number   // 0=SELF 1=PENDING_CONFIRM 2=CONFIRMED 3=REJECTED
  rejectReason: string | null

  active: boolean         // BE dùng "active", không phải "isActive"

  createdAt: string
  updatedAt: string
}

// Dùng cho DoctorProfileController trả về

export interface StaffResponse {
  staffId: string
  staffType: number       // 0=ADMIN 1=DOCTOR
  staffTypeName: string

  departmentId: number | null
  departmentName: string | null

  fullName: string
  phoneNumber: string
  email: string | null
  identityNumber: string | null

  gender: number          // 0=MALE 1=FEMALE 2=OTHER
  genderName: string

  degree: number | null   // 0=BS 1=CKI 2=CKII 3=ThS 4=TS 5=GS
  degreeName: string | null

  dateOfBirth: string | null   // "yyyy-MM-dd"
  hireDate: string | null

  avatarUrl: string | null
  coverImageUrl: string | null
  bio: string | null
  education: string | null
  certifications: string | null
  futureDirection: string | null
  profileSlug: string | null
  // BE trả về mảng object (id+imageUrl+caption+displayOrder), không phải mảng string thô
  certificateImages: {
    id: string
    imageUrl: string
    caption: string | null
    displayOrder: number
  }[] | null
  specialization: string | null
  experienceYears: number | null

  headOfDepartment: boolean   // BE dùng "headOfDepartment", không phải "isHead"
  active: boolean
  deleted: boolean

  createdAt: string
  updatedAt: string

  // Account info
  accountId: string | null
  accountLocked: boolean
}


// PATCH /api/doctor/profile
export interface UpdateDoctorProfileRequest {
  avatarUrl?: string
  coverImageUrl?: string
  bio?: string
  education?: string
  certifications?: string
  futureDirection?: string
  specialization?: string
  experienceYears?: number
}

// POST /api/doctor/schedules
export interface CreateDoctorScheduleRequest {
  serviceId: number
  roomId?: number
  workDate: string        // "yyyy-MM-dd"
  startTime: string       // "HH:mm"
  endTime: string
  maxSlots: number
}

// PUT /api/doctor/schedules/{id}
export interface UpdateDoctorScheduleRequest {
  serviceId: number
  roomId?: number
  workDate: string
  startTime: string
  endTime: string
  maxSlots: number
}

