// Made-up data for demo mode. Dates are relative to today so the dashboard always looks alive.
import { today, addDays } from './schema.js'

export function sample() {
  const now = today(), d = (n) => addDays(now, n)
  const mon = (k) => { const [y, m] = now.split('-').map(Number); return today(new Date(y, m - 1 + k, 1)).slice(0, 7) }
  const id = (p, i) => `${p}-${i}`
  const made = (n) => new Date(Date.now() + n * 864e5).toISOString()
  const rows = (p, keys, list, more = () => ({})) => list.map((v, i) => ({ id: id(p, i + 1), created_at: made(-40 + i), ...Object.fromEntries(keys.map((k, j) => [k, v[j] ?? null])), ...more(v, i) }))

  const team = rows('e', ['name', 'email', 'designation', 'department', 'phone', 'joined', 'role', 'admin'], [
    ['Asha Menon', 'asha@example.com', 'Principal designer', 'Design', '90000 00001', '2021-04-05', 'Admin', true],
    ['Vivek Nair', 'vivek@example.com', 'Project manager', 'Projects', '90000 00002', '2022-01-10', 'Manager', false],
    ['Sneha Thomas', 'sneha@example.com', '3D designer', 'Design', '90000 00003', '2023-06-01', 'Designer', false],
    ['Faisal Rahman', 'faisal@example.com', 'Site supervisor', 'Site', '90000 00004', '2022-09-15', 'Site supervisor', false],
    ['Divya Pillai', 'divya@example.com', 'Accountant', 'Accounts', '90000 00005', '2023-02-20', 'Accountant', false],
  ], () => ({ active: true, access: {}, user_id: null }))
  const project_types = rows('t', ['name'], [['3D design'], ['Renovation'], ['Full build'], ['Modular kitchen']])
  const clients = rows('c', ['name', 'phone', 'email', 'location', 'client_type', 'source', 'enquiry_date', 'budget', 'rep', 'status', 'requirements'], [
    ['Meera and Arjun Das', '90000 01001', 'meera@example.com', 'Kakkanad, Kochi', 'Residential', 'Instagram', d(-120), 1850000, 'e-1', 'Confirmed', 'Three-bedroom flat, warm wood, storage for books.'],
    ['Harbour Dental Clinic', '90000 01002', 'desk@example.com', 'Beach Road, Kozhikode', 'Commercial', 'Referral', d(-100), 1200000, 'e-2', 'Confirmed', 'Reception, two treatment rooms, easy to clean.'],
    ['Thomas Kurian', '90000 01003', 'thomas@example.com', 'Pala, Kottayam', 'Residential', 'Website', d(-90), 3200000, 'e-1', 'Confirmed', 'Old family house, keep the laterite walls.'],
    ['Blue Lamp Cafe', '90000 01004', 'cafe@example.com', 'Payyambalam, Kannur', 'Commercial', 'Walk-in', d(-60), 900000, 'e-2', 'Confirmed', '32 seats, open counter.'],
    ['Nadia Saleem', '90000 01005', 'nadia@example.com', 'Edappally, Kochi', 'Residential', 'Instagram', d(-45), 450000, 'e-3', 'Confirmed', 'Kitchen only.'],
    ['Rohan Varma', '90000 01006', null, 'Vyttila, Kochi', 'Residential', 'Referral', d(-12), 1500000, 'e-1', 'Negotiation', null],
    ['Palm Grove Resort', '90000 01007', 'gm@example.com', 'Bekal, Kasaragod', 'Commercial', 'Website', d(-8), 5500000, 'e-2', 'Proposal Sent', '12 rooms, phase one.'],
    ['Lakshmi Iyer', '90000 01008', null, 'Thrissur', 'Residential', 'Instagram', d(-3), 700000, 'e-3', 'Meeting Scheduled', null],
    ['Imran Sheikh', '90000 01009', null, 'Malappuram', 'Residential', 'Walk-in', d(-1), null, null, 'New Lead', null],
  ])
  const projects = rows('p', ['name', 'code', 'type', 'client', 'location', 'property', 'quoted', 'budget', 'start', 'due', 'finished', 'manager', 'status', 'members'], [
    ['Das residence', 'P-101', 't-3', 'c-1', 'Kakkanad, Kochi', 'Apartment', 1780000, 1250000, d(-75), d(24), null, 'e-2', 'Installation', ['e-1', 'e-3', 'e-4']],
    ['Harbour Dental', 'P-102', 't-3', 'c-2', 'Beach Road, Kozhikode', 'Commercial', 1150000, 800000, d(-60), d(5), null, 'e-2', 'Quality Check', ['e-3', 'e-4']],
    ['Kurian family house', 'P-103', 't-2', 'c-3', 'Pala, Kottayam', 'Villa', 3100000, 2300000, d(-40), d(110), null, 'e-1', 'Procurement', ['e-1', 'e-2', 'e-4']],
    ['Blue Lamp Cafe', 'P-104', 't-3', 'c-4', 'Payyambalam, Kannur', 'Commercial', 880000, 420000, d(-35), d(-2), null, 'e-2', 'Execution', ['e-4']],
    ['Saleem kitchen', 'P-105', 't-4', 'c-5', 'Edappally, Kochi', 'Apartment', 430000, 300000, d(-15), d(40), null, 'e-3', 'Design', ['e-3']],
    ['Studio showroom', 'P-100', 't-1', null, 'Kochi', 'Office', 0, 150000, d(-150), d(-80), d(-84), 'e-1', 'Completed', ['e-1']],
  ])
  const tasks = rows('k', ['title', 'project', 'assignee', 'priority', 'start', 'due', 'status', 'progress', 'others', 'depends_on', 'milestone', 'completed_on'], [
    ['Fix wardrobe shutters', 'p-1', 'e-4', 'High', d(-6), d(2), 'In Progress', 60, ['e-2'], null, false],
    ['Living room lighting layout', 'p-1', 'e-3', 'Medium', d(-20), d(-9), 'Completed', 100, [], null, false, d(-10)],
    ['Master bedroom handover', 'p-1', 'e-2', 'High', null, d(20), 'Not Started', 0, [], 'k-1', true],
    ['Final snag list', 'p-2', 'e-4', 'Urgent', d(-2), d(1), 'In Progress', 40, ['e-2'], null, false],
    ['Treatment room vinyl', 'p-2', 'e-4', 'High', d(-18), d(-5), 'Completed', 100, [], null, false, d(-4)],
    ['Signage approval', 'p-2', 'e-2', 'Medium', d(-8), d(3), 'Under Review', 80, [], null, false],
    ['Laterite wall treatment sample', 'p-3', 'e-1', 'Medium', d(-10), d(6), 'In Progress', 50, [], null, false],
    ['Order teak for staircase', 'p-3', 'e-2', 'High', d(-5), d(9), 'Not Started', 0, [], null, false],
    ['Measured drawings', 'p-3', 'e-3', 'High', d(-38), d(-25), 'Completed', 100, [], null, true, d(-26)],
    ['Counter carpentry', 'p-4', 'e-4', 'Urgent', d(-14), d(-3), 'In Progress', 70, [], null, false],
    ['Power upgrade permit', 'p-4', 'e-2', 'High', d(-20), d(-1), 'Blocked', 20, [], null, false],
    ['Seating mock-up', 'p-4', 'e-3', 'Low', d(-30), d(-22), 'Completed', 100, [], null, false, d(-22)],
    ['Kitchen 3D views', 'p-5', 'e-3', 'High', d(-6), d(4), 'Under Review', 85, ['e-1'], null, true],
    ['Appliance list from client', 'p-5', 'e-3', 'Low', d(-3), d(12), 'On Hold', 10, [], null, false],
  ])
  const visits = rows('v', ['purpose', 'project', 'assignee', 'date', 'time', 'location', 'report', 'issues', 'follow_up', 'pin'], [
    ['Snag inspection', 'p-2', 'e-4', d(1), '10:30', 'Beach Road, Kozhikode', null, null, null, '11.262600,75.767300'],
    ['Counter fitting check', 'p-4', 'e-4', d(2), '15:00', 'Payyambalam, Kannur', null, null, null, '11.868900,75.355500'],
    ['Client walkthrough', 'p-1', 'e-1', d(6), '11:00', 'Kakkanad, Kochi', null, null, null, '10.015900,76.341900'],
    ['Damp survey', 'p-3', 'e-2', d(-7), '09:30', 'Pala, Kottayam', 'North wall damp up to 60 cm.', 'Needs waterproofing before plaster.', d(8)],
    ['Site measurement', 'p-5', 'e-3', d(-13), '16:00', 'Edappally, Kochi', 'Measured. Gas line to be moved.', null, null],
  ])
  const suppliers = rows('s', ['name', 'contact', 'phone', 'email', 'category', 'address'], [
    ['Malabar Timber Depot', 'Sajid K', '90000 02001', 'timber@example.com', 'Timber', 'Kallai, Kozhikode'],
    ['Periyar Plywoods', 'Anil Jose', '90000 02002', 'ply@example.com', 'Plywood and laminate', 'Perumbavoor'],
    ['Lumen Lights', 'Reshma P', '90000 02003', 'lights@example.com', 'Lighting', 'MG Road, Kochi'],
    ['Coastal Tiles', 'Biju M', '90000 02004', 'tiles@example.com', 'Tiles and stone', 'Thrissur'],
  ])
  const materials = rows('m', ['name', 'category', 'project', 'qty', 'unit', 'unit_price', 'estimate', 'supplier', 'paid', 'status', 'date', 'delivery', 'used'], [
    ['BWP plywood 19 mm', 'Plywood', 'p-1', 85, 'Sheet', 3150, 270000, 's-2', 'Paid', 'Installed', d(-62), d(-55), 82],
    ['Oak laminate', 'Laminate', 'p-1', 60, 'Sheet', 1850, 105000, 's-2', 'Paid', 'Installed', d(-50), d(-46), 57],
    ['Track lights', 'Lighting', 'p-1', 24, 'Piece', 2400, 60000, 's-3', 'Pending', 'Delivered', d(-14), d(-8), 10],
    ['Medical-grade vinyl', 'Flooring', 'p-2', 900, 'Sq ft', 165, 150000, 's-4', 'Paid', 'Installed', d(-34), d(-28), 880],
    ['Reception desk stone', 'Stone', 'p-2', 1, 'Piece', 68000, 70000, 's-4', 'Paid', 'Installed', d(-30), d(-20), 1],
    ['Teak planks', 'Timber', 'p-3', 140, 'Sq ft', 2250, 330000, 's-1', 'Pending', 'Ordered', d(-4), d(10), 0],
    ['Lime plaster', 'Finish', 'p-3', 60, 'Kg', null, 24000, null, 'Pending', 'Quotation Received', null, d(18), null],
    ['Terrazzo tiles', 'Tiles', 'p-4', 640, 'Sq ft', 210, 130000, 's-4', 'Paid', 'Installed', d(-26), d(-21), 640],
    ['Pendant lamps', 'Lighting', 'p-4', 16, 'Piece', 5200, 70000, 's-3', 'Paid', 'Delivered', d(-16), d(-10), 0],
    ['Marine ply for counter', 'Plywood', 'p-4', 38, 'Sheet', 4100, 120000, 's-2', 'Pending', 'Delivered', d(-12), d(-9), 30],
    ['Soft-close hinges', 'Hardware', 'p-5', 48, 'Piece', null, 14000, null, 'Pending', 'Requested', null, d(20), null],
  ])
  const finance = rows('f', ['description', 'type', 'project', 'amount', 'date', 'category', 'pay_type', 'method', 'status', 'supplier'], [
    ['Advance, Das residence', 'Payment received', 'p-1', 540000, d(-74), null, 'Advance Payment', 'Bank Transfer', 'Paid'],
    ['Second instalment, Das', 'Payment received', 'p-1', 620000, d(-28), null, 'Instalment', 'Bank Transfer', 'Paid'],
    ['Advance, Harbour Dental', 'Payment received', 'p-2', 460000, d(-58), null, 'Advance Payment', 'Cheque', 'Paid'],
    ['Second instalment, Harbour', 'Payment received', 'p-2', 430000, d(-18), null, 'Instalment', 'Bank Transfer', 'Paid'],
    ['Advance, Kurian house', 'Payment received', 'p-3', 930000, d(-38), null, 'Advance Payment', 'Bank Transfer', 'Paid'],
    ['Advance, Blue Lamp', 'Payment received', 'p-4', 350000, d(-33), null, 'Advance Payment', 'UPI', 'Paid'],
    ['Advance, Saleem kitchen', 'Payment received', 'p-5', 130000, d(-14), null, 'Advance Payment', 'UPI', 'Paid'],
    ['Installation milestone, Das', 'Payment milestone', 'p-1', 400000, d(12), null, 'Instalment', null, 'Pending'],
    ['Carpentry team, Das', 'Labour cost', 'p-1', 215000, d(-22), 'Labour', null, 'Bank Transfer', 'Paid'],
    ['Transport, Das', 'Expense', 'p-1', 18000, d(-46), 'Transportation', null, 'Cash', 'Paid'],
    ['Flooring crew, Harbour', 'Labour cost', 'p-2', 96000, d(-24), 'Labour', null, 'Bank Transfer', 'Paid'],
    ['Partition installation', 'Expense', 'p-2', 74000, d(-15), 'Installation', null, 'Bank Transfer', 'Paid'],
    ['Site preparation, Kurian', 'Labour cost', 'p-3', 128000, d(-20), 'Labour', null, 'Cash', 'Paid'],
    ['Counter carpentry', 'Labour cost', 'p-4', 78000, d(-6), 'Labour', null, 'UPI', 'Pending'],
    ['Render software', 'Other expense', null, 14500, d(-32), 'Miscellaneous', null, 'Card', 'Paid'],
  ])
  const pay = [['e-1', 'S-01', 62000, 6000], ['e-2', 'S-02', 45000, 4000], ['e-3', 'S-03', 34000, 3000], ['e-4', 'S-04', 28000, 3500], ['e-5', 'S-05', 30000, 2000]]
  const salaries = rows('r', ['employee', 'employee_code', 'basic', 'allowances'], pay, () => ({ method: 'Bank Transfer' }))
  const advances = rows('a', ['employee', 'date', 'amount', 'notes'], [['e-4', `${mon(-1)}-12`, 8000, 'Family function'], ['e-3', d(-9), 5000, 'Laptop repair']])
  const payroll = [-2, -1].flatMap((k, i) => pay.map(([e, , b, a], j) => {
    const off = i === 1 && e === 'e-4' ? 8000 : 0
    return { id: `y-${i}${j}`, created_at: made(-30 + i), employee: e, month: mon(k), basic: b, allowances: a, bonus: 0, deductions: 0, recovered: off, paid: b + a - off, date: addDays(`${mon(k + 1)}-01`, -1), method: 'Bank Transfer' }
  }))
  const ev = (i, tbl, rec, title, a, b, n) => ({ id: `ev-${i}`, tbl, record_id: rec, title, old_status: a, new_status: b, created_at: made(n) })
  const events = [
    ev(1, 'projects', 'p-2', 'Harbour Dental', 'Installation', 'Quality Check', -3),
    ev(2, 'projects', 'p-1', 'Das residence', 'Execution', 'Installation', -7),
    ev(3, 'clients', 'c-7', 'Palm Grove Resort', 'Contacted', 'Proposal Sent', -2),
  ]
  return { team, project_types, clients, projects, tasks, visits, suppliers, materials, finance, salaries, advances, payroll, files: [], events }
}
