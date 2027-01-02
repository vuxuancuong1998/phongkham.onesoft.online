<?php

namespace App\Services;

use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use PharData;
use RuntimeException;
use SimpleXMLElement;

class DocTepNhapKho
{
    /** @return list<array{dong: int, mathuoc: string, soluong: string, solo: string, handung: string}> */
    public function read(UploadedFile $file): array
    {
        $extension = strtolower($file->getClientOriginalExtension());
        $rows = match ($extension) {
            'csv' => $this->csv($file->getPathname()),
            'xlsx' => $this->xlsx($file->getPathname()),
            default => throw $this->invalid('Vui lòng lưu tệp dưới dạng .xlsx hoặc .csv.'),
        };
        $header = array_map(
            fn ($text) => preg_replace('/[^a-z0-9]/', '', strtolower(Str::ascii(trim($text)))),
            array_shift($rows) ?? [],
        );
        $aliases = [
            'mathuoc' => ['mathuoc', 'matvt', 'barcode', 'mavach'],
            'soluong' => ['soluong', 'sl'],
            'solo' => ['solo', 'lo'],
            'handung' => ['handung', 'hsd'],
        ];
        $indexes = [];
        foreach ($aliases as $field => $names) {
            $index = array_key_first(array_filter($header, fn ($value) => in_array($value, $names, true)));
            if ($index === null) {
                throw $this->invalid('Tệp cần có các cột Mã thuốc (hoặc Mã vạch), Số lượng, Số lô, Hạn dùng.');
            }
            $indexes[$field] = $index;
        }

        $result = [];
        foreach ($rows as $index => $row) {
            if (! array_filter($row, fn ($value) => trim($value) !== '')) {
                continue;
            }
            $cell = fn (string $field): string => trim($row[$indexes[$field]] ?? '');
            $result[] = [
                'dong' => $index + 2,
                'mathuoc' => $cell('mathuoc'),
                'soluong' => $cell('soluong'),
                'solo' => $cell('solo'),
                'handung' => $this->date($cell('handung'), $extension === 'xlsx'),
            ];
        }
        if (! $result || count($result) > 500) {
            throw $this->invalid('Tệp phải có từ 1 đến 500 dòng thuốc.');
        }

        return $result;
    }

    /** @return list<array<int, string>> */
    private function csv(string $path): array
    {
        $stream = fopen($path, 'rb');
        if ($stream === false) {
            throw $this->invalid('Không thể mở tệp CSV.');
        }
        try {
            $first = fgets($stream) ?: '';
            $delimiter = substr_count($first, ';') > substr_count($first, ',') ? ';' : ',';
            rewind($stream);
            $rows = [];
            while (count($rows) <= 501 && ($row = fgetcsv($stream, separator: $delimiter, escape: '')) !== false) {
                $rows[] = array_map(fn ($value) => (string) $value, $row);
            }
            if ($rows) {
                $rows[0][0] = preg_replace('/^\xEF\xBB\xBF/', '', $rows[0][0]);
            }

            return $rows;
        } finally {
            fclose($stream);
        }
    }

    /** @return list<array<int, string>> */
    private function xlsx(string $path): array
    {
        $temp = tempnam(sys_get_temp_dir(), 'his-duoc-');
        if ($temp === false) {
            throw $this->invalid('Không thể mở tệp Excel.');
        }
        $archivePath = $temp.'.zip';
        try {
            if (! copy($path, $archivePath)) {
                throw new RuntimeException;
            }
            $archive = new PharData($archivePath);
            $sheet = $this->xml($archive, 'xl/worksheets/sheet1.xml');
            $strings = [];
            if (isset($archive['xl/sharedStrings.xml'])) {
                foreach ($this->xml($archive, 'xl/sharedStrings.xml')->si as $item) {
                    $strings[] = $this->text($item);
                }
            }
            $rows = [];
            foreach ($sheet->sheetData->row as $row) {
                if (count($rows) > 501) {
                    throw $this->invalid('Tệp phải có tối đa 500 dòng thuốc.');
                }
                $cells = [];
                foreach ($row->c as $cell) {
                    $column = 0;
                    foreach (str_split(rtrim((string) $cell['r'], '0123456789')) as $letter) {
                        $column = $column * 26 + ord($letter) - 64;
                    }
                    if ($column < 1 || $column > 256) {
                        continue;
                    }
                    $value = (string) $cell->v;
                    $cells[$column - 1] = match ((string) $cell['t']) {
                        's' => $strings[(int) $value] ?? '',
                        'inlineStr' => $this->text($cell->is),
                        default => $value,
                    };
                }
                $rows[] = $cells ? array_replace(array_fill(0, max(array_keys($cells)) + 1, ''), $cells) : [];
            }

            return $rows;
        } catch (ValidationException $exception) {
            throw $exception;
        } catch (\Exception) {
            throw $this->invalid('Không đọc được tệp Excel. Hãy kiểm tra trang tính đầu tiên hoặc lưu dưới dạng CSV UTF-8.');
        } finally {
            unset($archive);
            if (is_file($archivePath)) {
                unlink($archivePath);
            }
            unlink($temp);
        }
    }

    private function xml(PharData $archive, string $entry): SimpleXMLElement
    {
        if (! isset($archive[$entry]) || $archive[$entry]->getSize() > 4 * 1024 * 1024) {
            throw new RuntimeException;
        }
        $contents = $archive[$entry]->getContent();
        if (str_contains($contents, "\0") || preg_match('/<!DOCTYPE/i', $contents)) {
            throw new RuntimeException;
        }

        return @new SimpleXMLElement($contents, LIBXML_NONET);
    }

    private function text(SimpleXMLElement $item): string
    {
        $text = (string) $item->t;
        foreach ($item->r as $run) {
            $text .= (string) $run->t;
        }

        return $text;
    }

    private function date(string $value, bool $excel): string
    {
        if ($excel && ctype_digit($value) && (int) $value >= 61 && (int) $value <= 2958465) {
            return CarbonImmutable::create(1899, 12, 30)->addDays((int) $value)->toDateString();
        }

        return preg_replace('~^(\d{2})/(\d{2})/(\d{4})$~', '$3-$2-$1', $value);
    }

    private function invalid(string $message): ValidationException
    {
        return ValidationException::withMessages(['tep' => $message]);
    }
}
