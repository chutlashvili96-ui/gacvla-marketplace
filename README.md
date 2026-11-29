# გაცვლა-გამოცვლა

**იყიდე • გაყიდე • გაცვალე • გააჩუქე**

განცხადებების პლატფორმა საქართველოსთვის: ნივთების ყიდვა, გაყიდვა, გაცვლა, გაჩუქება, "ვეძებ" განცხადებები და მომსახურება.
ავტომობილები და უძრავი ქონება აქ არ განთავსდება.

ტექნოლოგიები: Next.js 16 (App Router), TypeScript, Tailwind CSS v4, Supabase (Auth + PostgreSQL).

## გაშვება

```bash
npm install
cp .env.example .env.local   # ჩაწერე Supabase-ის მონაცემები
npm run dev                  # http://localhost:3000
```

`npm run build` ამოწმებს ტიპებს და ქმნის production ვერსიას, `npm run lint` კი კოდის სტილს ამოწმებს.

Supabase-ის გარეშეც იმუშავებს: საიტი გაიხსნება, ხოლო რეგისტრაციისა და შესვლის ფორმები გეტყვის, რომ ავტორიზაცია ჯერ არ არის დაკავშირებული.

## Supabase-ის მომზადება

1. **ბაზა.** Supabase → SQL Editor-ში გაუშვი `supabase/migrations/0001_profiles_and_auth.sql`.
   თუ ძველი `schema.sql` უკვე გაშვებულია, ეს ფაილი უსაფრთხოდ განაახლებს მას და არსებულ მომხმარებლებს არ შეეხება.
   `0002_marketplace_draft.sql` ჯერ **არ** გაუშვა: ეს განცხადებების ცხრილების პროექტია შემდეგი ეტაპისთვის.
2. **ცვლადები.** `NEXT_PUBLIC_SUPABASE_URL` და `NEXT_PUBLIC_SUPABASE_ANON_KEY` ჩაწერე `.env.local`-ში და Vercel-ზე
   (Project Settings → Environment Variables). სახელები იგივეა, რაც ადრე იყო.
3. **ბმულები.** Authentication → URL Configuration:
   - Site URL: `https://gacvla-marketplace.vercel.app`
   - Redirect URLs: `https://gacvla-marketplace.vercel.app/**` და `http://localhost:3000/**`
   - ძველი საიტის დომენი დატოვე allow list-ში, თუ კვლავ იყენებ.
4. **ადმინის ინსტრუმენტები.** SQL Editor-ში გაუშვი `supabase/admin_tools.sql`. შემდეგ დანიშნე საწყისი ადმინი:
   ```sql
   UPDATE public.profiles SET role = 'admin'
   WHERE lower(email) = lower('chutlashvili96@gmail.com')
   RETURNING email, role;
   ```
5. **ელ-ფოსტის შაბლონები (რეკომენდებულია).** Authentication → Email Templates:
   - Confirm signup: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/account`
   - Reset password: `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/auth/update-password`

   ასე ბმული სხვა ბრაუზერში ან ტელეფონზე გახსნისასაც იმუშავებს. სტანდარტული შაბლონებიც მუშაობს, მაგრამ მხოლოდ იმ ბრაუზერში, სადაც მოთხოვნა გაიგზავნა.

Service-role გასაღები არასდროს ჩაწერო `NEXT_PUBLIC_` ცვლადში ან ბრაუზერის კოდში.

## რა მუშაობს

- მთავარი გვერდი: კატეგორიები, ახალი, პოპულარული, ახლომდებარე და უფასო განცხადებები. ეს ჯერ სანიმუშო მონაცემებია.
- რეგისტრაცია, ელ-ფოსტის დადასტურება, შესვლა, გასვლა, პაროლის აღდგენა და შეცვლა. ყველაფერი რეალურად მუშაობს Supabase-ით.
- სესია cookie-ში ინახება, ამიტომ სერვერმაც იცის, ვინ არის შესული. `proxy.ts` სესიას ავტომატურად აახლებს.
- `/account` აჩვენებს პროფილს ბაზიდან. "განცხადების დამატება" და "რჩეულები" შესვლას მოითხოვს.
- ადმინს `/admin`-ზე შეუძლია მომხმარებლების ნახვა და ჩვეულებრივი ანგარიშების შეჩერება/აღდგენა (`admin_tools.sql`-ის გაშვების შემდეგ).
- შეჩერებული ანგარიში (`is_suspended`) აპში სტუმრად ჩაითვლება და ვერ შევა დაცულ გვერდებზე.

## რა არ არის ჯერ (განზრახ)

განცხადებების დამატება და მართვა, ცოცხალი ძებნა, განცხადების გვერდის შენახული მონაცემები, რჩეულების შენახვა, მიმოწერა, განცხადებების მოდერაცია და საჩივრების მართვა.
ეს ფუნქციები შემდეგ ეტაპებზე დაემატება.

სტრუქტურა და შემდეგი ეტაპები: `docs/ARCHITECTURE.md`. ძველ ვერსიასთან შედარება: `docs/CHANGES.md`.
