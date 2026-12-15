package migrations

import "go.laravel.com/db"

var All = []db.Migration{
	{Name: "0001_01_01_000000_create_users_table", Run: createUsersTable},
	{Name: "0001_01_01_000001_create_cache_table", Run: createCacheTable},
	{Name: "0001_01_01_000002_create_jobs_table", Run: createJobsTable},
	{Name: "2026_12_05_000001_create_clinic_tables", Run: createClinicTables},
	{Name: "2026_12_05_000002_seed_clinic_data", Run: seedClinicData},
	{Name: "2026_12_12_000001_add_roles_and_user_links", Run: addRolesAndUserLinks},
	{Name: "2026_12_15_000001_add_guest_contact_to_patients", Run: addGuestContactToPatients},
}
