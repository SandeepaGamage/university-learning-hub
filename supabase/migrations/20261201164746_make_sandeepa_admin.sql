-- Sandeepa's account on the live site becomes the admin. Roles are changed only by migrations.
-- Does nothing in any database where that account does not exist (dev, tests).
update public.profiles set role = 'admin' where id = '13490193-aa3b-4b81-9c38-6305311e1c6a';
