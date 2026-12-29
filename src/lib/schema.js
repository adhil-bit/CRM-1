import { readPin } from './places.js'

// Every record type in one place. Forms, tables, search, CSV and Excel export are all generated from this.
export const PROJECT_STATUS = ['New', 'Planning', 'Design', 'Approval', 'Procurement', 'Execution', 'Installation', 'Quality Check', 'In Progress', 'Completed', 'On Hold', 'Cancelled']
export const TASK_STATUS = ['Not Started', 'In Progress', 'Under Review', 'On Hold', 'Completed', 'Blocked']
export const CLIENT_STATUS = ['New Lead', 'Contacted', 'Meeting Scheduled', 'Proposal Sent', 'Negotiation', 'Confirmed', 'Lost']
export const MATERIAL_STATUS = ['Requested', 'Quotation Received', 'Approved', 'Ordered', 'Delivered', 'Installed']
export const EXPENSE_CATEGORY = ['Material', 'Labour', 'Transportation', 'Installation', 'Design', 'Site', 'Miscellaneous']
export const ENTRY_TYPE = ['Payment received', 'Payment milestone', 'Expense', 'Material cost', 'Labour cost', 'Other expense']
export const PAY_METHOD = ['Cash', 'Bank Transfer', 'UPI', 'Cheque', 'Card']
export const CLOSED = ['Completed', 'Cancelled']

const f = (k, label, t = 'text', more = {}) => ({ k, label, t, ...more })

export const ENTITIES = {
  clients: {
    section: 'clients', one: 'client', many: 'Clients', title: 'name', status: 'status', files: true,
    cols: ['name', 'phone', 'location', 'client_type', 'budget', 'rep', 'status'],
    fields: [
      f('name', 'Client name', 'text', { req: true, wide: true }),
      f('phone', 'Contact number', 'tel'),
      f('email', 'Email', 'email'),
      f('location', 'Address and project location', 'text', { wide: true }),
      f('client_type', 'Client type', 'select', { opts: ['Residential', 'Commercial'], def: 'Residential' }),
      f('source', 'Lead source'),
      f('enquiry_date', 'Enquiry date', 'date', { def: 'today' }),
      f('budget', 'Budget', 'money'),
      f('rep', 'Sales rep', 'ref', { ref: 'team' }),
      f('status', 'Status', 'select', { opts: CLIENT_STATUS, def: 'New Lead' }),
      f('requirements', 'Requirements', 'long'),
      f('notes', 'Communication history and notes', 'long'),
    ],
  },
  projects: {
    section: 'projects', one: 'project', many: 'Projects', title: 'name', status: 'status', files: true,
    cols: ['name', 'code', 'type', 'client', 'location', 'due', 'progress', 'status'],
    computed: { progress: { label: 'Progress', t: 'pct' } },
    fields: [
      f('name', 'Project name', 'text', { req: true, wide: true }),
      f('code', 'Project ID'),
      f('type', 'Project type', 'ref', { ref: 'project_types' }),
      f('client', 'Client', 'ref', { ref: 'clients' }),
      f('contact', 'Client contact details'),
      f('location', 'Location'),
      f('property', 'Property type', 'select', { opts: ['Apartment', 'Villa', 'Office', 'Commercial'], def: 'Apartment' }),
      f('quoted', 'Quoted to client', 'money', { hint: 'What the client will pay. Pending payments are worked out from this.' }),
      f('budget', 'Estimated budget', 'money', { hint: 'What you plan to spend.' }),
      f('start', 'Start date', 'date'),
      f('due', 'Expected completion', 'date', { after: 'start' }),
      f('finished', 'Actual completion', 'date', { after: 'start' }),
      f('manager', 'Project manager', 'ref', { ref: 'team' }),
      f('status', 'Status', 'select', { opts: PROJECT_STATUS, def: 'New' }),
      f('members', 'Assigned employees', 'refs', { ref: 'team', wide: true }),
      f('team_notes', 'Team notes', 'text', { wide: true }),
      f('description', 'Description', 'long'),
      f('links', 'Document links', 'long'),
    ],
  },
  tasks: {
    section: 'tasks', one: 'task', many: 'Tasks', title: 'title', status: 'status', files: true,
    cols: ['title', 'project', 'assignee', 'priority', 'due', 'progress', 'status'],
    fields: [
      f('title', 'Task title', 'text', { req: true, wide: true }),
      f('description', 'Description', 'long'),
      f('project', 'Project', 'ref', { ref: 'projects' }),
      f('assignee', 'Assigned to', 'ref', { ref: 'team' }),
      f('others', 'Also assigned to', 'refs', { ref: 'team', wide: true }),
      f('member_notes', 'Other notes on members', 'text', { wide: true }),
      f('priority', 'Priority', 'select', { opts: ['Low', 'Medium', 'High', 'Urgent'], def: 'Medium' }),
      f('status', 'Status', 'select', { opts: TASK_STATUS, def: 'Not Started' }),
      f('start', 'Start date', 'date'),
      f('due', 'Due date', 'date', { after: 'start' }),
      f('progress', 'Progress %', 'num', { min: 0, max: 100, def: 0 }),
      f('milestone', 'Milestone', 'bool'),
      f('depends_on', 'Depends on', 'ref', { ref: 'tasks', wide: true }),
      f('updates', 'Daily updates and comments', 'long'),
      f('links', 'Attachment links', 'long'),
    ],
  },
  visits: {
    section: 'visits', one: 'visit', many: 'Site visits', title: 'purpose', files: true,
    cols: ['purpose', 'project', 'date', 'time', 'assignee', 'location', 'pin', 'follow_up'],
    fields: [
      f('purpose', 'Purpose', 'text', { req: true, wide: true }),
      f('project', 'Project', 'ref', { ref: 'projects' }),
      f('assignee', 'Assigned to', 'ref', { ref: 'team' }),
      f('date', 'Visit date', 'date', { req: true, def: 'today' }),
      f('time', 'Time', 'time'),
      f('location', 'Site location', 'text', { wide: true }),
      f('pin', 'Map location', 'place', { fills: 'location' }),
      f('checklist', 'Inspection checklist', 'long'),
      f('report', 'Visit report', 'long'),
      f('issues', 'Issues identified', 'long'),
      f('follow_up', 'Next follow-up', 'date', { after: 'date' }),
      f('photos', 'Photo links', 'long'),
    ],
  },
  materials: {
    section: 'materials', one: 'material', many: 'Materials', title: 'name', status: 'status', files: true,
    cols: ['name', 'category', 'project', 'qty', 'unit_price', 'cost', 'supplier', 'paid', 'status'],
    computed: { cost: { label: 'Total', t: 'money' } },
    fields: [
      f('name', 'Material', 'text', { req: true, wide: true }),
      f('category', 'Category'),
      f('project', 'Project', 'ref', { ref: 'projects' }),
      f('qty', 'Quantity', 'num', { min: 0 }),
      f('unit', 'Unit', 'text', { list: ['Piece', 'Sheet', 'Sq ft', 'Metre', 'Litre', 'Kg', 'Set', 'Box'] }),
      f('unit_price', 'Unit price paid', 'money', { hint: 'Leave empty until it is bought. It counts as a cost once there is a price.' }),
      f('estimate', 'Estimated cost', 'money'),
      f('supplier', 'Supplier', 'ref', { ref: 'suppliers' }),
      f('supplier_note', 'Supplier note'),
      f('invoice', 'Invoice number'),
      f('paid', 'Payment status', 'select', { opts: ['Pending', 'Paid'], def: 'Pending' }),
      f('used', 'Quantity used', 'num', { min: 0 }),
      f('wasted', 'Quantity wasted', 'num', { min: 0 }),
      f('status', 'Status', 'select', { opts: MATERIAL_STATUS, def: 'Requested' }),
      f('bill', 'Bill link'),
      f('date', 'Purchase date', 'date'),
      f('delivery', 'Expected delivery', 'date'),
    ],
  },
  suppliers: {
    section: 'suppliers', one: 'supplier', many: 'Suppliers', title: 'name',
    cols: ['name', 'contact', 'phone', 'email', 'category'],
    fields: [
      f('name', 'Supplier name', 'text', { req: true, wide: true }),
      f('contact', 'Contact person'),
      f('phone', 'Phone', 'tel'),
      f('email', 'Email', 'email'),
      f('category', 'Category'),
      f('address', 'Address', 'long'),
      f('notes', 'Notes', 'long'),
    ],
  },
  finance: {
    section: 'finance', one: 'entry', many: 'Finance', title: 'description', status: 'status', files: true,
    cols: ['description', 'project', 'type', 'category', 'amount', 'date', 'status'],
    fields: [
      f('description', 'Description', 'text', { req: true, wide: true }),
      f('type', 'Entry type', 'select', { opts: ENTRY_TYPE, def: 'Payment received', hint: 'Bought something you already listed in Materials? Leave it out here, or it counts twice.' }),
      f('project', 'Project', 'ref', { ref: 'projects' }),
      f('amount', 'Amount', 'money', { req: true }),
      f('date', 'Date', 'date', { req: true, def: 'today' }),
      f('category', 'Expense category', 'select', { opts: EXPENSE_CATEGORY, blank: true, when: (r) => !r.type?.startsWith('Payment') }),
      f('pay_type', 'Payment type', 'select', { opts: ['Advance Payment', 'Instalment', 'Final Payment', 'Additional Payment'], blank: true, when: (r) => r.type?.startsWith('Payment') }),
      f('method', 'Payment method', 'select', { opts: PAY_METHOD, blank: true }),
      f('reference', 'Reference number'),
      f('status', 'Payment status', 'select', { opts: ['Paid', 'Pending'], def: 'Paid' }),
      f('supplier', 'Supplier or recipient', 'ref', { ref: 'suppliers', when: (r) => !r.type?.startsWith('Payment') }),
      f('link', 'Invoice link', 'text', { wide: true }),
    ],
  },
  payroll: {
    section: 'payroll', one: 'payroll record', many: 'Payroll', title: 'employee',
    cols: ['employee', 'month', 'gross', 'recovered', 'deductions', 'net', 'paid', 'state', 'date'],
    computed: { gross: { label: 'Gross', t: 'money' }, net: { label: 'Net payable', t: 'money' }, state: { label: 'Status', t: 'status' } },
    fields: [
      f('employee', 'Employee', 'ref', { ref: 'team', req: true }),
      f('month', 'Month', 'month', { req: true, def: 'month' }),
      f('basic', 'Basic salary', 'money', { hint: 'Leave empty to use the salary record.' }),
      f('allowances', 'Allowances', 'money', { hint: 'Leave empty to use the salary record.' }),
      f('bonus', 'Bonus and incentives', 'money'),
      f('recovered', 'Advance recovered', 'money'),
      f('deductions', 'Deductions', 'money'),
      f('paid', 'Amount paid', 'money'),
      f('date', 'Payment date', 'date'),
      f('method', 'Payment method', 'select', { opts: PAY_METHOD.slice(0, 4), blank: true }),
    ],
  },
  salaries: {
    section: 'payroll', one: 'salary record', many: 'Salary records', title: 'employee',
    cols: ['employee', 'employee_code', 'basic', 'allowances', 'method'],
    fields: [
      f('employee', 'Employee', 'ref', { ref: 'team', req: true }),
      f('employee_code', 'Employee ID'),
      f('basic', 'Basic salary', 'money', { req: true }),
      f('allowances', 'Allowances', 'money'),
      f('method', 'Payment method', 'select', { opts: PAY_METHOD.slice(0, 4), blank: true }),
    ],
  },
  advances: {
    section: 'payroll', one: 'advance', many: 'Salary advances', title: 'employee',
    cols: ['employee', 'date', 'amount', 'notes'],
    fields: [
      f('employee', 'Employee', 'ref', { ref: 'team', req: true }),
      f('date', 'Date', 'date', { req: true, def: 'today' }),
      f('amount', 'Amount', 'money', { req: true }),
      f('notes', 'Notes', 'long'),
    ],
  },
  team: {
    section: 'team', one: 'employee', many: 'Team', title: 'name',
    cols: ['name', 'designation', 'department', 'phone', 'joined', 'role'],
    fields: [
      f('name', 'Employee name', 'text', { req: true, wide: true }),
      f('email', 'Email', 'email', { hint: 'Needed for their login.' }),
      f('phone', 'Phone', 'tel'),
      f('designation', 'Designation'),
      f('department', 'Department'),
      f('joined', 'Joining date', 'date'),
    ],
  },
  project_types: { section: 'projects', one: 'project type', many: 'Project types', title: 'name', cols: ['name'], fields: [f('name', 'Name', 'text', { req: true })] },
}

export const TABLES = [...Object.keys(ENTITIES), 'files', 'events']

export const SECTIONS = [
  ['clients', 'Clients'], ['projects', 'Projects'], ['tasks', 'Tasks'], ['visits', 'Site visits'],
  ['materials', 'Materials'], ['suppliers', 'Suppliers'], ['finance', 'Finance'], ['payroll', 'Payroll'], ['reports', 'Reports'],
]
const all = (lvl) => Object.fromEntries(SECTIONS.map(([k]) => [k, lvl]))
export const ROLES = {
  Manager: { ...all('edit'), payroll: 'none' },
  Designer: { clients: 'view', projects: 'edit', tasks: 'edit', visits: 'edit', materials: 'view' },
  'Site supervisor': { tasks: 'edit', visits: 'edit', materials: 'edit', suppliers: 'view' },
  Accountant: { projects: 'view', materials: 'view', suppliers: 'edit', finance: 'edit', payroll: 'edit', reports: 'view' },
}

// Colour group for each status. The word is always shown next to it.
export const TONE = {
  Completed: 'good', Confirmed: 'good', Paid: 'good', Delivered: 'good', Installed: 'good', Accepted: 'good',
  Blocked: 'bad', Lost: 'bad', Cancelled: 'bad', Urgent: 'bad',
  'On Hold': 'warn', Pending: 'warn', 'Partially Paid': 'warn', High: 'warn', Negotiation: 'warn', Approval: 'warn', 'Under Review': 'warn',
  New: 'idle', 'New Lead': 'idle', 'Not Started': 'idle', Requested: 'idle', Low: 'idle',
}

export function blank(entity, preset = {}) {
  const r = {}
  for (const x of ENTITIES[entity].fields) {
    if (x.def === 'today') r[x.k] = today()
    else if (x.def === 'month') r[x.k] = today().slice(0, 7)
    else if (x.def !== undefined) r[x.k] = x.def
    else if (x.t === 'refs') r[x.k] = []
    else if (x.t === 'bool') r[x.k] = false
  }
  return { ...r, ...preset }
}

export function validate(entity, r) {
  const e = {}
  for (const x of ENTITIES[entity].fields) {
    if (x.when && !x.when(r)) continue
    const v = r[x.k]
    const empty = v === undefined || v === null || String(v).trim() === ''
    if (x.req && empty) e[x.k] = x.t === 'ref' ? 'Choose one.' : `Enter the ${x.label.toLowerCase()}.`
    else if (!empty && (x.t === 'money' || x.t === 'num')) {
      if (!Number.isFinite(Number(v))) e[x.k] = 'Enter a number.'
      else if (Number(v) < (x.min ?? 0)) e[x.k] = `Must be ${x.min ?? 0} or more.`
      else if (x.max !== undefined && Number(v) > x.max) e[x.k] = `Must be ${x.max} or less.`
      else if (x.req && x.t === 'money' && Number(v) === 0) e[x.k] = 'Enter an amount above 0.'
    } else if (!empty && x.t === 'date' && !/^\d{4}-\d\d-\d\d$/.test(v)) e[x.k] = 'Enter a full date.'
    else if (!empty && x.t === 'month' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(v)) e[x.k] = 'Enter a month.'
    else if (!empty && x.t === 'select' && !x.opts.includes(v)) e[x.k] = 'Choose one from the list.'
    else if (!empty && x.t === 'place' && !readPin(v)) e[x.k] = 'Pick the location on the map again.'
    else if (typeof v === 'string' && v.length > 20000) e[x.k] = 'This is too long. Keep it under 20,000 characters.'
    else if (!empty && x.t === 'email' && !/^\S+@\S+\.\S+$/.test(v)) e[x.k] = 'Check the email address.'
    if (!e[x.k] && x.after && v && r[x.after] && v < r[x.after]) {
      e[x.k] = `Must be on or after the ${ENTITIES[entity].fields.find((y) => y.k === x.after).label.toLowerCase()}.`
    }
  }
  return e
}

// Turns form values into clean database values.
export function clean(entity, r) {
  const out = {}
  for (const x of ENTITIES[entity].fields) {
    let v = r[x.k]
    if (x.when && !x.when(r)) v = null
    if (typeof v === 'string') v = v.trim()
    if (v === '' || v === undefined) v = x.t === 'refs' ? [] : x.t === 'bool' ? false : null
    if (v !== null && (x.t === 'money' || x.t === 'num')) v = Number(v)
    out[x.k] = v
  }
  if (entity === 'tasks') {
    if (out.status === 'Completed') { out.progress = 100; out.completed_on = r.completed_on || today() } else {
      out.completed_on = null
      if (r.completed_on && out.progress === 100) out.progress = 90
    }
  }
  if (entity === 'projects' && out.status === 'Completed' && !out.finished) out.finished = today()
  return out
}

export function today(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number)
  return today(new Date(y, m - 1, d + n))
}
