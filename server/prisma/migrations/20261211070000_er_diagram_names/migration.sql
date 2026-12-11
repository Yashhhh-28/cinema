-- Rename tables and columns to match the ER diagram (snake_case). Renames keep all data.

-- foreign keys reference old names; drop now, re-added at the end
ALTER TABLE `Booking` DROP FOREIGN KEY `Booking_showId_fkey`, DROP FOREIGN KEY `Booking_userId_fkey`;
ALTER TABLE `BookingSeat` DROP FOREIGN KEY `BookingSeat_bookingId_fkey`, DROP FOREIGN KEY `BookingSeat_seatId_fkey`, DROP FOREIGN KEY `BookingSeat_showId_fkey`;
ALTER TABLE `Payment` DROP FOREIGN KEY `Payment_bookingId_fkey`;
ALTER TABLE `Screen` DROP FOREIGN KEY `Screen_theatreId_fkey`;
ALTER TABLE `Seat` DROP FOREIGN KEY `Seat_screenId_fkey`;
ALTER TABLE `SeatLock` DROP FOREIGN KEY `SeatLock_seatId_fkey`, DROP FOREIGN KEY `SeatLock_showId_fkey`, DROP FOREIGN KEY `SeatLock_userId_fkey`;
ALTER TABLE `Show` DROP FOREIGN KEY `Show_movieId_fkey`, DROP FOREIGN KEY `Show_screenId_fkey`;

RENAME TABLE `User` TO `user`, `Movie` TO `movie`, `Theatre` TO `theatre`, `Screen` TO `screen`, `Seat` TO `seat`,
  `Show` TO `show`, `Booking` TO `booking`, `BookingSeat` TO `booking_seat`, `SeatLock` TO `seat_lock`, `Payment` TO `payment`;

ALTER TABLE `user` RENAME COLUMN `id` TO `user_id`, RENAME COLUMN `passwordHash` TO `password_hash`,
  RENAME COLUMN `tokenVersion` TO `token_version`, RENAME COLUMN `createdAt` TO `created_at`;
ALTER TABLE `movie` RENAME COLUMN `id` TO `movie_id`, RENAME COLUMN `durationMins` TO `duration_mins`,
  RENAME COLUMN `posterUrl` TO `poster_url`, RENAME COLUMN `releaseDate` TO `release_date`;
ALTER TABLE `theatre` RENAME COLUMN `id` TO `theatre_id`;
ALTER TABLE `screen` RENAME COLUMN `id` TO `screen_id`, RENAME COLUMN `theatreId` TO `theatre_id`, RENAME COLUMN `totalSeats` TO `total_seats`;
ALTER TABLE `seat` RENAME COLUMN `id` TO `seat_id`, RENAME COLUMN `screenId` TO `screen_id`;
ALTER TABLE `show` RENAME COLUMN `id` TO `show_id`, RENAME COLUMN `movieId` TO `movie_id`, RENAME COLUMN `screenId` TO `screen_id`,
  RENAME COLUMN `startTime` TO `start_time`, RENAME COLUMN `endTime` TO `end_time`, RENAME COLUMN `basePrice` TO `base_price`;
ALTER TABLE `booking` RENAME COLUMN `id` TO `booking_id`, RENAME COLUMN `userId` TO `user_id`, RENAME COLUMN `showId` TO `show_id`,
  RENAME COLUMN `totalAmount` TO `total_amount`, RENAME COLUMN `createdAt` TO `created_at`;
ALTER TABLE `booking_seat` RENAME COLUMN `id` TO `booking_seat_id`, RENAME COLUMN `bookingId` TO `booking_id`,
  RENAME COLUMN `showId` TO `show_id`, RENAME COLUMN `seatId` TO `seat_id`;
ALTER TABLE `seat_lock` RENAME COLUMN `showId` TO `show_id`, RENAME COLUMN `seatId` TO `seat_id`,
  RENAME COLUMN `userId` TO `user_id`, RENAME COLUMN `expiresAt` TO `expires_at`;
ALTER TABLE `payment` RENAME COLUMN `id` TO `payment_id`, RENAME COLUMN `bookingId` TO `booking_id`,
  RENAME COLUMN `transactionRef` TO `transaction_ref`, RENAME COLUMN `createdAt` TO `created_at`;

-- seat_lock gets its own lock_id key (ER diagram); (show_id, seat_id) stays unique so a seat has one holder
ALTER TABLE `seat_lock` DROP PRIMARY KEY,
  ADD COLUMN `lock_id` INTEGER NOT NULL AUTO_INCREMENT FIRST,
  ADD PRIMARY KEY (`lock_id`),
  ADD UNIQUE INDEX `seat_lock_show_id_seat_id_key`(`show_id`, `seat_id`);

-- indexes and foreign keys under their new names
-- DropIndex
DROP INDEX `Booking_showId_fkey` ON `booking`;

-- DropIndex
DROP INDEX `BookingSeat_bookingId_fkey` ON `booking_seat`;

-- DropIndex
DROP INDEX `BookingSeat_seatId_fkey` ON `booking_seat`;

-- DropIndex
DROP INDEX `Screen_theatreId_fkey` ON `screen`;

-- DropIndex
DROP INDEX `SeatLock_seatId_fkey` ON `seat_lock`;

-- DropIndex
DROP INDEX `Show_movieId_fkey` ON `show`;

-- AddForeignKey
ALTER TABLE `screen` ADD CONSTRAINT `screen_theatre_id_fkey` FOREIGN KEY (`theatre_id`) REFERENCES `theatre`(`theatre_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `seat` ADD CONSTRAINT `seat_screen_id_fkey` FOREIGN KEY (`screen_id`) REFERENCES `screen`(`screen_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `show` ADD CONSTRAINT `show_movie_id_fkey` FOREIGN KEY (`movie_id`) REFERENCES `movie`(`movie_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `show` ADD CONSTRAINT `show_screen_id_fkey` FOREIGN KEY (`screen_id`) REFERENCES `screen`(`screen_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking` ADD CONSTRAINT `booking_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking` ADD CONSTRAINT `booking_show_id_fkey` FOREIGN KEY (`show_id`) REFERENCES `show`(`show_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking_seat` ADD CONSTRAINT `booking_seat_booking_id_fkey` FOREIGN KEY (`booking_id`) REFERENCES `booking`(`booking_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking_seat` ADD CONSTRAINT `booking_seat_show_id_fkey` FOREIGN KEY (`show_id`) REFERENCES `show`(`show_id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `booking_seat` ADD CONSTRAINT `booking_seat_seat_id_fkey` FOREIGN KEY (`seat_id`) REFERENCES `seat`(`seat_id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `seat_lock` ADD CONSTRAINT `seat_lock_show_id_fkey` FOREIGN KEY (`show_id`) REFERENCES `show`(`show_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `seat_lock` ADD CONSTRAINT `seat_lock_seat_id_fkey` FOREIGN KEY (`seat_id`) REFERENCES `seat`(`seat_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `seat_lock` ADD CONSTRAINT `seat_lock_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `user`(`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `payment` ADD CONSTRAINT `payment_booking_id_fkey` FOREIGN KEY (`booking_id`) REFERENCES `booking`(`booking_id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- RenameIndex
ALTER TABLE `booking` RENAME INDEX `Booking_status_createdAt_idx` TO `booking_status_created_at_idx`;

-- RenameIndex
ALTER TABLE `booking` RENAME INDEX `Booking_userId_createdAt_idx` TO `booking_user_id_created_at_idx`;

-- RenameIndex
ALTER TABLE `booking_seat` RENAME INDEX `BookingSeat_showId_seatId_key` TO `booking_seat_show_id_seat_id_key`;

-- RenameIndex
ALTER TABLE `movie` RENAME INDEX `Movie_genre_idx` TO `movie_genre_idx`;

-- RenameIndex
ALTER TABLE `movie` RENAME INDEX `Movie_language_idx` TO `movie_language_idx`;

-- RenameIndex
ALTER TABLE `payment` RENAME INDEX `Payment_bookingId_key` TO `payment_booking_id_key`;

-- RenameIndex
ALTER TABLE `payment` RENAME INDEX `Payment_transactionRef_key` TO `payment_transaction_ref_key`;

-- RenameIndex
ALTER TABLE `seat` RENAME INDEX `Seat_screenId_row_number_key` TO `seat_screen_id_row_number_key`;

-- RenameIndex
ALTER TABLE `seat_lock` RENAME INDEX `SeatLock_expiresAt_idx` TO `seat_lock_expires_at_idx`;

-- RenameIndex
ALTER TABLE `seat_lock` RENAME INDEX `SeatLock_userId_idx` TO `seat_lock_user_id_idx`;

-- RenameIndex
ALTER TABLE `show` RENAME INDEX `Show_screenId_startTime_idx` TO `show_screen_id_start_time_idx`;

-- RenameIndex
ALTER TABLE `show` RENAME INDEX `Show_startTime_idx` TO `show_start_time_idx`;

-- RenameIndex
ALTER TABLE `theatre` RENAME INDEX `Theatre_city_idx` TO `theatre_city_idx`;

-- RenameIndex
ALTER TABLE `user` RENAME INDEX `User_email_key` TO `user_email_key`;

