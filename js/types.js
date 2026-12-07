/**
 * @fileoverview t-eod 전역 데이터 자료형(Type) 명세 모듈
 */
/** @typedef {{id: string, name: string, type: string, size: number, dataUrl: string}} AttachmentItem */
/** @typedef {{id: string, name: string, owner: string, phone: string, mobile: string, account: string, taxId: string, taxPw: string, note: string, attachments: AttachmentItem[], createdAt: string}} ClientRecord */
/** @typedef {{id: string, clientId: string, clientName: string, contact: string, serviceDate: string, dueDate: string, completedDate: string, channel: string, requestType: string, status: string, staff: string, content: string, note: string, attachments: AttachmentItem[]}} ServiceRecord */
/** @typedef {{id: string, date: string, sourceType: string, sourceId: string, clientName: string, category: string, title: string, detail: string, status: string, attachments: AttachmentItem[]}} WorkRecord */
/** @typedef {{id: string, date: string, title: string, priority: string, completed: boolean, note: string, attachments: AttachmentItem[]}} ChecklistRecord */
/** @typedef {{securityEnabled: boolean, accessPassword: string, maskingEnabled: boolean, theme: 'light'|'dark', dateTimeFormat: 'date'|'datetime', templates: {service: string[], work: string[]}}} AppSettings */
/** @typedef {{meta: {appName: string, version: string, updatedAt: string}, settings: AppSettings, clients: ClientRecord[], services: ServiceRecord[], works: WorkRecord[], checklists: ChecklistRecord[]}} TeodDatabase */
