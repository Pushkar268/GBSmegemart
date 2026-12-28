import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261228100815 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "retail_variant" drop constraint if exists "retail_variant_variant_id_unique";`);
    this.addSql(`alter table if exists "retail_product" drop constraint if exists "retail_product_product_id_unique";`);
    this.addSql(`create table if not exists "banner" ("id" text not null, "image_url" text not null, "alt" text not null, "link" text null, "position" integer not null default 0, "is_active" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "banner_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_banner_deleted_at" ON "banner" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "retail_product" ("id" text not null, "product_id" text not null, "brand" text null, "hsn_code" text null, "gst_rate" real not null default 0, "is_loose" boolean not null default false, "price_per_kg" numeric null, "mrp_per_kg" numeric null, "raw_price_per_kg" jsonb null, "raw_mrp_per_kg" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "retail_product_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_retail_product_product_id_unique" ON "retail_product" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_retail_product_deleted_at" ON "retail_product" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "retail_variant" ("id" text not null, "variant_id" text not null, "mrp" numeric null, "grams" integer null, "raw_mrp" jsonb null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "retail_variant_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_retail_variant_variant_id_unique" ON "retail_variant" ("variant_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_retail_variant_deleted_at" ON "retail_variant" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "banner" cascade;`);

    this.addSql(`drop table if exists "retail_product" cascade;`);

    this.addSql(`drop table if exists "retail_variant" cascade;`);
  }

}
