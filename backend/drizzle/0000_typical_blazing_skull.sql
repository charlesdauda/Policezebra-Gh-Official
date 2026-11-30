CREATE TYPE "public"."order_status" AS ENUM('pending', 'paid', 'processing', 'shipped', 'fulfilled', 'failed', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('initialized', 'success', 'failed', 'abandoned');--> statement-breakpoint
CREATE TABLE "admin_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(254) NOT NULL,
	"password_hash" text NOT NULL,
	"role" varchar(40) DEFAULT 'admin' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"product_id" varchar(120) NOT NULL,
	"product_name" varchar(240) NOT NULL,
	"color" varchar(80) NOT NULL,
	"size" varchar(40) NOT NULL,
	"quantity" integer NOT NULL,
	"unit_price_pesewas" integer NOT NULL,
	"total_price_pesewas" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "order_receipt_emails" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"recipient_email" varchar(254) NOT NULL,
	"status" varchar(30) DEFAULT 'pending' NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"resend_email_id" varchar(180),
	"last_error" text,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_number" varchar(40) NOT NULL,
	"reference" varchar(100) NOT NULL,
	"customer_name" varchar(180) NOT NULL,
	"customer_email" varchar(254) NOT NULL,
	"customer_phone" varchar(40) NOT NULL,
	"region" varchar(100) NOT NULL,
	"city" varchar(120) NOT NULL,
	"delivery_address" text NOT NULL,
	"google_maps_link" text,
	"delivery_instructions" text,
	"subtotal_pesewas" integer NOT NULL,
	"delivery_fee_pesewas" integer NOT NULL,
	"total_pesewas" integer NOT NULL,
	"status" "order_status" DEFAULT 'pending' NOT NULL,
	"inventory_review_required" boolean DEFAULT false NOT NULL,
	"reservation_expires_at" timestamp with time zone,
	"paid_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_order_number_unique" UNIQUE("order_number"),
	CONSTRAINT "orders_reference_unique" UNIQUE("reference")
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"paystack_reference" varchar(120) NOT NULL,
	"transaction_id" varchar(120),
	"amount_pesewas" integer NOT NULL,
	"currency" varchar(3) DEFAULT 'GHS' NOT NULL,
	"channel" varchar(40),
	"status" "payment_status" DEFAULT 'initialized' NOT NULL,
	"gateway_response" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_paystack_reference_unique" UNIQUE("paystack_reference")
);
--> statement-breakpoint
CREATE TABLE "product_variants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" varchar(120) NOT NULL,
	"color" varchar(80) NOT NULL,
	"size" varchar(40) NOT NULL,
	"sku" varchar(180) NOT NULL,
	"stock_quantity" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "product_variants_sku_unique" UNIQUE("sku")
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" varchar(120) PRIMARY KEY NOT NULL,
	"name" varchar(240) NOT NULL,
	"slug" varchar(240) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"price_pesewas" integer NOT NULL,
	"category" varchar(120) NOT NULL,
	"image_path" text,
	"gallery" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "store_settings" (
	"id" varchar(40) PRIMARY KEY DEFAULT 'main' NOT NULL,
	"store_name" varchar(180) DEFAULT 'Police Zebra' NOT NULL,
	"store_description" text DEFAULT '' NOT NULL,
	"logo_url" text,
	"contact_email" varchar(254),
	"contact_phone" varchar(40),
	"whatsapp_number" varchar(40),
	"social_links" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"announcement" text,
	"store_open" boolean DEFAULT true NOT NULL,
	"maintenance_mode" boolean DEFAULT false NOT NULL,
	"low_stock_threshold" integer DEFAULT 5 NOT NULL,
	"notification_settings" jsonb DEFAULT '{"newOrders":true,"successfulPayments":true,"lowStock":true}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_key" varchar(180) NOT NULL,
	"event_type" varchar(100) NOT NULL,
	"processed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "webhook_events_event_key_unique" UNIQUE("event_key")
);
--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_receipt_emails" ADD CONSTRAINT "order_receipt_emails_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_variants" ADD CONSTRAINT "product_variants_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "order_receipt_emails_order_unique" ON "order_receipt_emails" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_receipt_emails_status_idx" ON "order_receipt_emails" USING btree ("status");--> statement-breakpoint
CREATE INDEX "orders_status_created_idx" ON "orders" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "orders_email_idx" ON "orders" USING btree ("customer_email");--> statement-breakpoint
CREATE INDEX "payments_order_idx" ON "payments" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "product_variant_unique" ON "product_variants" USING btree ("product_id","color","size");--> statement-breakpoint
CREATE INDEX "variants_product_idx" ON "product_variants" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "products_active_idx" ON "products" USING btree ("active");