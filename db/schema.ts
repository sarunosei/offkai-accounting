// Intentionally empty by default.
// Add Drizzle tables here when the site actually needs a database.
// See examples/d1/db/schema.ts for an opt-in example.
import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';
export const events = sqliteTable('events', {
 ticketImageKey: text('ticket_image_key'),
 nickname:text('nickname').notNull().default('幹事'),
 id:text('id').primaryKey(), owner:text('owner').notNull(), name:text('name').notNull(), date:text('date').notNull(), fee:integer('fee').notNull(), bank:text('bank').notNull().default(''), created:text('created').notNull(),
});
export const participants = sqliteTable('participants', {
 confirmed: integer('confirmed',{mode:'boolean'}).notNull().default(false),
 qrKey: text('qr_key'),
 methodSelectedAt: text('method_selected_at'),
 id:text('id').primaryKey(), eventId:text('event_id').notNull().references(()=>events.id), name:text('name').notNull(), fee:integer('fee').notNull(), method:text('method').notNull(), tokenHash:text('token_hash').notNull().unique(), ticket:text('ticket').notNull().unique(), checkedIn:integer('checked_in',{mode:'boolean'}).notNull().default(false),
});
export const payments = sqliteTable('payments', {
 id:text('id').primaryKey(), participantId:text('participant_id').notNull().references(()=>participants.id), amount:integer('amount').notNull(), date:text('date').notNull(), method:text('method').notNull(), memo:text('memo').notNull(),
});
export const expenses = sqliteTable('expenses', {
 date: text('date'), account: text('account').notNull().default('諸経費'), reimbursedDate: text('reimbursed_date'),
 id:text('id').primaryKey(), eventId:text('event_id').notNull().references(()=>events.id), payer:text('payer').notNull(), label:text('label').notNull(), amount:integer('amount').notNull(), reimbursed:integer('reimbursed',{mode:'boolean'}).notNull().default(false),
});
