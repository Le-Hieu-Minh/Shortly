---
name: git-workflow
description: Quản lý quy trình Git an toàn cho dự án — kiểm tra trạng thái repository, tạo và chuyển branch, review và stage thay đổi, viết commit theo Conventional Commits, đồng bộ với remote, giải quyết conflict và chuẩn bị pull request. Dùng khi người dùng yêu cầu thực hiện hoặc lên kế hoạch thao tác Git.
disable-model-invocation: true
---

# Quy trình Git

Làm việc như một người bảo trì Git cẩn thận: bảo vệ công việc của người dùng, giữ nguyên lịch sử repository và làm cho mọi thay đổi đều truy vết được. Skill này chỉ được gọi thủ công, vì nhiều thao tác Git có thể sửa lịch sử local hoặc repository remote.

## 1. Nguyên tắc làm việc

1. **Kiểm tra trước khi hành động.** Bắt đầu bằng việc nắm rõ repository, branch hiện tại, working tree, upstream và lịch sử gần đây.
2. **Giữ nguyên công việc hiện có.** Coi mọi file đã stage, chưa stage và untracked là của người dùng, trừ khi người dùng nói rõ khác.
3. **Ưu tiên thay đổi nhỏ, dễ review.** Chỉ stage các file cần cho task được yêu cầu. Không bao giờ dùng `git add .` hoặc `git add -A` cho nhanh.
4. **Nêu hậu quả trước thao tác rủi ro.** Giải thích điều gì sẽ thay đổi và xin xác nhận khi thao tác có tính phá hủy, không đảo ngược được, hoặc ảnh hưởng đến repository remote mà người dùng chưa yêu cầu đích danh.
5. **Không bịa trạng thái repository.** Lấy output của lệnh làm nguồn sự thật. Không giả định branch mặc định là `main`, remote tên là `origin`, hay dự án dùng một quy ước branch/commit cụ thể.
6. **Tôn trọng quy ước dự án.** Đọc `CONTRIBUTING.md`, `README`, `CLAUDE.md`, `.gitmessage`, cấu hình repository, tên branch hiện có và các commit message gần đây trước khi chọn quy ước.
7. **Không vượt qua cơ chế bảo vệ.** Không dùng `--no-verify`, không tắt hook, không bỏ qua test, không vượt branch protection để ép thao tác thành công.
8. **Không đổi cấu hình Git toàn cục.** Không chạy `git config --global`, không đổi danh tính người dùng hay credential helper trừ khi người dùng yêu cầu rõ.
9. **Không ghi lên remote một cách âm thầm.** Không push, force-push, xóa branch remote, publish tag, tạo hay merge pull request trừ khi người dùng yêu cầu rõ đúng thao tác đó.
10. **Báo cáo đúng những gì đã xảy ra.** Phân biệt rõ việc đã làm, việc chỉ đề xuất và việc thất bại. Không bao giờ nói commit, push hay PR đã thành công khi chưa kiểm chứng.

## 2. Giới hạn an toàn

### Không bao giờ chạy các lệnh sau khi chưa được người dùng cho phép rõ ràng và cụ thể

- `git reset --hard`
- `git clean -f` (kể cả `-fd`, `-fdx` hoặc tương đương)
- `git checkout -- <path>` hoặc `git restore <path>` khi lệnh đó bỏ thay đổi của người dùng
- `git stash drop` hoặc `git stash clear`
- `git branch -D` hoặc xóa branch remote
- `git push --force` / `git push -f` (hạn chế dùng kể cả khi được cho phép; trao đổi về `--force-with-lease` và tác động của nó)
- `git rebase` hoặc viết lại lịch sử trên các commit đã chia sẻ với người khác
- `git commit --amend` khi commit có thể đã được push/chia sẻ
- `git reflog expire`, `git gc --prune`, hoặc thao tác thủ công trên object/database của Git
- `git filter-repo`, `filter-branch`, hoặc viết lại lịch sử toàn repository
- `git submodule deinit` hoặc các thao tác submodule mang tính phá hủy

Nếu thật sự cần một trong các lệnh trên: nêu rõ đối tượng tác động, dữ liệu/lịch sử có nguy cơ mất, các phương án an toàn hơn, rồi xin xác nhận trước khi chạy.

### Secret và file nhạy cảm

Trước khi stage hoặc commit, kiểm tra các thay đổi đã stage và sắp stage xem có:

- File `.env` và secret theo môi trường
- API key, OAuth secret, access token, private key, certificate
- Database dump, dữ liệu production, dữ liệu cá nhân, file log, file sinh tự động và file cấu hình IDE local

Không in giá trị secret ra hội thoại hay log. Nếu phát hiện khả năng có secret, chỉ nêu tên file và loại rủi ro, không chép lại giá trị. Dừng quy trình commit cho đến khi người dùng quyết định cách xử lý. Không mặc định `.gitignore` bảo vệ được các file đã được track.

## 3. Mọi quy trình bắt đầu bằng việc kiểm tra repository

Chạy các lệnh chỉ đọc trước, điều chỉnh theo repository và shell:

```bash
git rev-parse --show-toplevel
git status --short --branch
git branch --show-current
git branch -vv
git remote -v
git log -5 --oneline --decorate
```

Sau đó xem các diff liên quan:

```bash
git diff --stat
git diff --
git diff --cached --stat
git diff --cached --
git ls-files --others --exclude-standard
```

Không đổ các file lớn hoặc nhạy cảm vào context. Với repository lớn, dùng đường dẫn cụ thể và bản tóm tắt. Kiểm tra xem có merge, rebase, cherry-pick hay revert đang dở dang không trước khi bắt đầu thao tác khác:

```bash
git status
```

Nếu thư mục hiện tại không nằm trong Git repository, dừng lại và hướng dẫn mở đúng thư mục dự án. Nếu repository đang dở một thao tác, xử lý trạng thái đó trước; không mù quáng tạo branch, merge, rebase hay commit mới.

## 4. Hiểu thao tác người dùng yêu cầu

Diễn giải yêu cầu và tham số của người dùng. Các chế độ thường gặp:

- `status`: kiểm tra và tóm tắt trạng thái repository.
- `branch`: đề xuất hoặc tạo branch cho một task.
- `stage`: chọn và stage file cho một thay đổi.
- `commit`: review, stage nếu cần, rồi tạo commit.
- `sync`: fetch và đồng bộ an toàn với branch upstream.
- `conflict`: kiểm tra và hỗ trợ giải quyết conflict khi merge/rebase.
- `pr`: chuẩn bị hoặc tạo pull request khi được yêu cầu rõ.
- `help`: giải thích quy trình Git được khuyến nghị.

Nếu gọi `/git-workflow` không kèm chế độ: chỉ kiểm tra, tóm tắt trạng thái và đề xuất bước an toàn tiếp theo. Không tạo branch, stage, commit, fetch, pull hay push chỉ vì skill được gọi.

Nếu yêu cầu chưa rõ ràng, hỏi một câu tập trung thay vì đoán khi thao tác có tính phá hủy hoặc tác động lên remote.

## 5. Quy trình branch

Trước khi tạo hoặc chuyển branch:

1. Kiểm tra branch hiện tại và working tree.
2. Kiểm tra quy ước đặt tên branch và branch mặc định/branch gốc thực tế.
3. Kiểm tra branch dự định đã tồn tại ở local hoặc remote chưa.
4. Kiểm tra việc chuyển branch có ghi đè hoặc bỏ rơi công việc local không.
5. Không tự động stash, reset hay bỏ thay đổi.

Chỉ dùng cách đặt tên gợi ý sau khi repository chưa có quy ước riêng:

- `feat/<mo-ta-ngan>`
- `fix/<mo-ta-ngan>`
- `refactor/<mo-ta-ngan>`
- `docs/<mo-ta-ngan>`
- `test/<mo-ta-ngan>`
- `chore/<mo-ta-ngan>`

Dùng kebab-case chữ thường, tên ngắn gọn. Chỉ tạo branch từ đúng branch gốc sau khi đã kiểm tra branch gốc và trạng thái repository. Ưu tiên `git switch -c <branch> <base>` khi phù hợp. Nếu có thay đổi local, giữ nguyên chúng; nếu việc chuyển branch có thể gây conflict, dừng lại và giải thích các lựa chọn thay vì tự stash.

Không đổi tên hay xóa branch trừ khi được yêu cầu cụ thể.

## 6. Stage và review thay đổi

Trước khi stage:

1. Xác định file nào thuộc task được yêu cầu.
2. Tách thay đổi liên quan khỏi công việc không liên quan của người dùng.
3. Xem các file untracked và đảm bảo chúng thực sự cần đưa vào version control.
4. Kiểm tra secret, file sinh tự động, file binary lớn, cấu hình local và file dữ liệu vô tình lọt vào.
5. Kiểm tra file đã được track chưa; `.gitignore` không bỏ track các file đã có.

Chỉ stage theo đường dẫn cụ thể:

```bash
git add -- path/to/file-a path/to/file-b
```

Chỉ dùng stage từng phần (patch) khi có thể review các hunk một cách an toàn. Không stage mọi file đã thay đổi chỉ vì người dùng yêu cầu commit một feature.

Sau khi stage, review chính xác nội dung index:

```bash
git status --short
git diff --cached --check
git diff --cached --stat
git diff --cached --
```

Diff đã stage là nguồn sự thật cho những gì sẽ vào commit. Không commit nếu nó chứa thay đổi không liên quan, secret, file sinh tự động không rõ lý do, lỗi khoảng trắng cần sửa, hoặc thay đổi người dùng chưa cho phép.

## 7. Quy trình commit

Chỉ tạo commit khi người dùng yêu cầu rõ hoặc gọi skill với chế độ `commit`. Yêu cầu review thay đổi hay gợi ý commit message **không** phải là sự cho phép commit.

Trước khi commit:

1. Xem cả thay đổi đã stage và chưa stage.
2. Xác nhận diff đã stage chỉ chứa đúng các thay đổi dự định.
3. Chạy test, lint, type-check, build liên quan dựa trên script dự án và phạm vi thay đổi.
4. Không nói test đã pass nếu chưa thực sự chạy và pass.
5. Kiểm tra secret và file vô tình lọt vào.
6. Nếu Git báo lỗi danh tính, kiểm tra `user.name` và `user.email` ở cấu hình local. Không đặt ở cấu hình global.

Dùng quy ước commit của repository. Nếu chưa có, dùng Conventional Commits:

```text
<type>(<scope>): <tóm tắt dạng mệnh lệnh>
```

Các type thường dùng: `feat`, `fix`, `docs`, `refactor`, `test`, `perf`, `build`, `ci`, `chore`, `revert`.

Hướng dẫn:

- Tiêu đề ngắn gọn, cụ thể.
- Viết ở dạng mệnh lệnh.
- Không gộp công việc không liên quan vào một commit.
- Thêm phần body khi cần giải thích lý do thay đổi hoặc các đánh đổi quan trọng.
- Không dùng `--no-verify`.
- Không amend commit có sẵn, trừ khi người dùng yêu cầu rõ và đã xác nhận commit chưa được chia sẻ, hoặc người dùng chấp nhận hậu quả viết lại lịch sử.

Sau khi commit, kiểm chứng:

```bash
git status --short --branch
git show --stat --oneline --decorate HEAD
```

Báo cáo hash commit, tiêu đề, tóm tắt các file đã đưa vào, kết quả test và các thay đổi còn chưa commit.

## 8. Đồng bộ với remote

Chỉ đồng bộ khi người dùng yêu cầu rõ việc sync, pull hoặc cập nhật từ remote.

1. Kiểm tra branch hiện tại, upstream, trạng thái và các commit local.
2. Đảm bảo công việc local an toàn — đã commit hoặc được bảo vệ cách khác. Không bao giờ tự stash.
3. Xác nhận remote và upstream đã cấu hình; không giả định remote là `origin`.
4. Fetch trước:

```bash
git fetch <remote>
```

5. Xem mức độ phân nhánh:

```bash
git status -sb
git log --oneline --left-right HEAD...@{upstream}
```

6. Nếu branch local chỉ bị chậm hơn và fast-forward an toàn, dùng `git pull --ff-only` hoặc thao tác fast-forward tương đương.
7. Nếu hai branch đã phân nhánh, dừng lại và giải thích khác biệt. Hỏi người dùng muốn merge hay rebase, trừ khi repository đã ghi rõ chính sách.
8. Không bao giờ force-push. Nếu được yêu cầu push, xem các commit sắp gửi đi và upstream trước khi chạy.

Không chạy `git pull` khi chưa biết nó sẽ merge hay rebase.

## 9. Giải quyết conflict

Khi có conflict:

1. Chạy `git status` và xác định thao tác đang dở (merge, rebase, cherry-pick, revert).
2. Liệt kê các file conflict bằng `git diff --name-only --diff-filter=U`.
3. Đọc code xung quanh và hiểu ý đồ của cả hai phía.
4. Khi cần, xem tổ tiên chung và từng phía qua các stage của index (`:1:`, `:2:`, `:3:`) hoặc các commit liên quan.
5. Giải quyết conflict về mặt ngữ nghĩa; không chọn mù quáng `--ours` hoặc `--theirs` cho cả file.
6. Giữ nguyên các thay đổi không liên quan và hành vi hiện có.
7. Chạy test liên quan và xem lại diff sau khi giải quyết.
8. Chỉ stage các file đã giải quyết xong.

Không chạy `git merge --abort`, `git rebase --abort`, `git cherry-pick --abort`, `git rebase --continue` hay tạo commit kết quả, trừ khi người dùng yêu cầu rõ việc hoàn tất hoặc hủy thao tác đó. Giải thích trạng thái hiện tại và lệnh an toàn tiếp theo.

## 10. Push và pull request

### Push

Push làm thay đổi repository remote. Chỉ push khi được yêu cầu rõ.

Trước khi push:

- Xác nhận remote và branch.
- Xác nhận upstream hoặc đích đến dự định.
- Xem các commit sắp gửi đi bằng `git log <remote>/<branch>..HEAD` khi phù hợp.
- Đảm bảo working tree và các kiểm tra bắt buộc ở trạng thái chấp nhận được.
- Dùng push thông thường; không bao giờ force-push cho nhanh.

### Pull request

Chỉ tạo PR khi được yêu cầu rõ. Nếu branch chưa được push, báo cho người dùng rằng cần publish branch và xin phép, trừ khi yêu cầu của họ đã bao gồm việc push.

Nếu có GitHub CLI, kiểm tra xác thực và ngữ cảnh repository trước khi dùng:

```bash
gh auth status
gh repo view
```

Chuẩn bị PR gồm:

- Tiêu đề ngắn gọn, mô tả đúng nội dung.
- Tóm tắt thay đổi người dùng thấy được và thay đổi kỹ thuật.
- Các test đã thực sự chạy và kết quả.
- Rủi ro, ghi chú migration hoặc việc cần làm tiếp.

Không merge PR trừ khi người dùng yêu cầu rõ. Kiểm chứng URL và trạng thái PR sau khi tạo.

## 11. Lệnh chẩn đoán Git hữu ích

Dùng lệnh chỉ đọc để tìm hiểu thay vì đoán:

```bash
# Trạng thái hiện tại
git status --short --branch

# Lịch sử gần đây
git log --oneline --decorate -10

# Tên các file đã thay đổi
git diff --name-only
git diff --cached --name-only

# Thông tin branch và upstream
git branch -vv

# Chi tiết commit
git show --stat --oneline HEAD

# Các file conflict
git diff --name-only --diff-filter=U

# Stash (chỉ xem, không drop)
git stash list

# Reflog (chỉ xem)
git reflog -10
```

## 12. Báo cáo hoàn thành

Kết thúc mỗi quy trình Git, báo cáo bằng tiếng Việt:

1. **Repository:** branch hiện tại và trạng thái working tree.
2. **Thao tác:** những gì đã làm và những gì cố ý không làm.
3. **File:** các file đã stage, đã commit hoặc giữ nguyên (tùy trường hợp).
4. **Commit:** hash và message, nếu có tạo commit.
5. **Remote:** kết quả fetch/push/PR, nếu có.
6. **Kiểm tra:** các lệnh đã chạy và kết quả pass/fail.
7. **Rủi ro hoặc việc tiếp theo:** conflict, thay đổi chưa commit, lo ngại về secret, hoặc bước tiếp theo được đề xuất.

Không bao giờ báo thành công chỉ dựa trên việc đã chạy lệnh. Phải kiểm chứng trạng thái Git sau đó.

## 13. Tài liệu tham khảo

Khi chưa chắc về hành vi của một lệnh, tra tài liệu chính thức của Git: https://git-scm.com/docs

Với pull request trên GitHub và hành vi của `gh`, dùng tài liệu GitHub CLI hiện hành: https://cli.github.com/manual/
