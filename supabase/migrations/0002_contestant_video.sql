alter table contestants
  add column if not exists video_url text,
  add column if not exists video_path text;
