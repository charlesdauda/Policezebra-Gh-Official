CREATE TYPE "public"."order_payment_status" AS ENUM('pending', 'paid');--> statement-breakpoint
CREATE TABLE "manual_payment_confirmations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"amount_pesewas" integer NOT NULL,
	"confirmed_by" uuid NOT NULL,
	"confirmed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "manual_payment_confirmations_order_id_unique" UNIQUE("order_id")
);
--> statement-breakpoint
DROP INDEX "order_receipt_emails_order_unique";--> statement-breakpoint
ALTER TABLE "order_receipt_emails" ADD COLUMN "email_type" varchar(40) NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "payment_status" "order_payment_status" DEFAULT 'pending' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "approved_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "approved_by" uuid;--> statement-breakpoint
ALTER TABLE "manual_payment_confirmations" ADD CONSTRAINT "manual_payment_confirmations_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "manual_payment_confirmations" ADD CONSTRAINT "manual_payment_confirmations_confirmed_by_admin_users_id_fk" FOREIGN KEY ("confirmed_by") REFERENCES "public"."admin_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_approved_by_admin_users_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."admin_users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "order_receipt_emails_order_type_unique" ON "order_receipt_emails" USING btree ("order_id","email_type");