package cl.duoc.dsy2205.moderation.controller;

import cl.duoc.dsy2205.moderation.dto.ModerationDtos.*;
import cl.duoc.dsy2205.moderation.security.SecurityConfig;
import cl.duoc.dsy2205.moderation.service.ModerationService;
import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import static org.mockito.Mockito.*;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(AdminController.class)
@Import(SecurityConfig.class)
@TestPropertySource(properties="app.jwt-secret=test-only-signing-key-at-least-32-characters")
class AdminApiTest {
    @Autowired MockMvc mvc;
    @MockitoBean ModerationService service;

    @Test
    void onlyAdminsCanReadOrModerateContent() throws Exception {
        var member=jwt().authorities(new SimpleGrantedAuthority("ROLE_USER"));
        var admin=jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));
        LocalDateTime now=LocalDateTime.now();
        var hidden=new TopicResponse(4L,"Tema","Contenido","HIDDEN",2L,"Java",3L,"Ana",now,now,0);
        var active=new TopicResponse(4L,"Tema","Contenido","ACTIVE",2L,"Java",3L,"Ana",now,now,0);
        when(service.topics()).thenReturn(List.of(hidden));
        when(service.comments()).thenReturn(List.of(new CommentResponse(5L,"Respuesta","ACTIVE","Ana",4L,now)));
        when(service.hideTopic(4L)).thenReturn(hidden);
        when(service.restoreTopic(4L)).thenReturn(active);
        mvc.perform(get("/api/admin/topics")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/topics").with(member)).andExpect(status().isForbidden());
        mvc.perform(put("/api/admin/topics/4/hide").with(member)).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/topics").with(admin)).andExpect(status().isOk()).andExpect(jsonPath("$[0].status").value("HIDDEN"));
        mvc.perform(get("/api/admin/comments").with(admin)).andExpect(status().isOk());
        mvc.perform(put("/api/admin/topics/4/hide").with(admin)).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("HIDDEN"));
        mvc.perform(put("/api/admin/topics/4/restore").with(admin)).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ACTIVE"));
        mvc.perform(put("/api/admin/comments/5/hide").with(admin)).andExpect(status().isOk());
        mvc.perform(put("/api/admin/comments/5/restore").with(admin)).andExpect(status().isOk());
        verify(service).hideComment(5L);
        verify(service).restoreComment(5L);
    }
}
