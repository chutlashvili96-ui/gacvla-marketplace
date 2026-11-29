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

1. **ბაზა.** Supabase → SQL Editor-ში ერთხელ, ამ მიმდევრობით გაუშვი `0001_profiles_and_auth.sql`,
   `0002_marketplace_core.sql` და `0003_account_activity_and_orders.sql`.
2. **ადმინის ინსტრუმენტები.** ამის შემდეგ გაუშვი `supabase/admin_tools.sql`, შემდეგ `0004_admin_listing_access.sql` და `0005_listing_photo_storage.sql`.
3. **ცვლადები.** `NEXT_PUBLIC_SUPABASE_URL` და `NEXT_PUBLIC_SUPABASE_ANON_KEY` ჩაწერე `.env.local`-ში და Vercel-ზე
   (Project Settings → Environment Variables). გადახდის სერვერისთვის Vercel-ზე არაპუბლიკურად დაამატე `SUPABASE_SERVICE_ROLE_KEY`, `BOG_CLIENT_ID` და `BOG_CLIENT_SECRET`.
   ეს გასაღებები არასდროს ჩაწერო `NEXT_PUBLIC_` ცვლადებში ან არ გააზიარო ჩატში.
4. **BOG Merchant.** რეალურ გადახდამდე საქართველოს ბანკში გააქტიურე e-commerce და Split ფუნქცია. თითოეულ გამყიდველს კაბინეტში უნდა ჰქონდეს მოქმედი GEL IBAN.
   გადახდის ფორმა Split-ისთვის ბარათის მეთოდს იყენებს.
5. **ბმულები.** Authentication → URL Configuration:
   - Site URL: `https://gacvla-marketplace.vercel.app`
   - Redirect URLs: `https://gacvla-marketplace.vercel.app/**` და `http://localhost:3000/**`
   - ძველი საიტის დომენი დატოვე allow list-ში, თუ კვლავ იყენებ.
6. **ადმინი.** დანიშნე საწყისი ადმინი:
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
- `/account` აჩვენებს პროფილს, განცხადებებს, შეტყობინებებს, გაყიდვების ბრუნვას, ჩარიცხულ შემოსავალსა და შესყიდვებს ცალ-ცალკე.
- განცხადების შექმნის შემდეგ და რედაქტირების გვერდზე შესაძლებელია მაქსიმუმ 6 JPG/PNG/WebP ფოტოს ატვირთვა (5 MB-მდე თითოეული); ფოტოები Supabase Storage-ში ინახება.
- ადმინს `/admin`-ზე შეუძლია მომხმარებლების ნახვა და შეჩერება/აღდგენა; მომხმარებლის სახელზე გადასვლით იხილავს მის პროფილსა და ტელეფონს, შეცვლის პროფილის მონაცემებს და გაუგზავნის პაროლის აღდგენის ბმულს (`admin_tools.sql`-ის გაშვების შემდეგ).
- შეჩერებული ანგარიში (`is_suspended`) აპში სტუმრად ჩაითვლება და ვერ შევა დაცულ გვერდებზე.

## რა არ არის ჯერ (განზრახ)

ძებნის ფილტრები, რჩეულები, გაცვლის/უფასო/მოთხოვნის ტიპის შეთანხმებები, განცხადებების მოდერაცია და საჩივრები.
BOG Split-ის თანხის გაყოფის შემდეგ დაბრუნება უკვე გადარიცხულ თანხებს ავტომატურად უკან არ აბრუნებს; დაბრუნების პროცესი ბიზნესთან უნდა შეთანხმდეს.

სტრუქტურა და შემდეგი ეტაპები: `docs/ARCHITECTURE.md`. ძველ ვერსიასთან შედარება: `docs/CHANGES.md`.
